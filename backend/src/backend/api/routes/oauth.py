"""Sign in with Google or GitHub (authorization code flow with PKCE).

The dashboard server keeps the state and PKCE verifier in an HttpOnly cookie. This API holds
the client secrets, talks to the provider and decides which account the person gets.

Accounts from before sign-up codes have unverified emails, so an account that already uses the provider's email may
have been created by someone else. Such an account is only connected after its password is given.
"""

import os
import re
import secrets
from datetime import timedelta
from typing import Literal
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict, Field
from pymongo.errors import DuplicateKeyError

from backend.api.routes.auth import Credentials, session, throttle
from backend.api.routes.password_reset import digest
from backend.auth.mailer import app_url
from backend.auth.security import hash_password, verify_password
from backend.auth.source import source_of
from backend.billing import new_account, now
from backend.mongo_util.mongo_client import mongo_client

router = APIRouter()
identities = mongo_client.db.identities  # _id is "<provider>:<their user id>", so it is unique by design
links = mongo_client.db.identity_links
Provider = Literal["google", "github"]
PROVIDERS = {
    "google": {
        "authorize": "https://accounts.google.com/o/oauth2/v2/auth",
        "token": "https://oauth2.googleapis.com/token",
        "profile": "https://openidconnect.googleapis.com/v1/userinfo",
        "scope": "openid email profile",
    },
    "github": {
        "authorize": "https://github.com/login/oauth/authorize",
        "token": "https://github.com/login/oauth/access_token",
        "profile": "https://api.github.com/user",
        "emails": "https://api.github.com/user/emails",
        "scope": "read:user user:email",
    },
}


def client_of(provider: str) -> tuple[str, str] | None:
    pair = tuple(os.getenv(f"{provider.upper()}_CLIENT_{part}", "").strip() for part in ("ID", "SECRET"))
    return pair if all(pair) else None


def require_client(provider: str) -> tuple[str, str]:
    client = client_of(provider)
    if not client:
        raise HTTPException(404, "This sign-in method is not available.")
    return client


def redirect_uri(provider: str) -> str:
    return f"{app_url()}/api/auth/{provider}/callback"


@router.get("/providers")
async def providers():
    return {"providers": [name for name in PROVIDERS if client_of(name)]}


class StartRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    provider: Provider
    state: str = Field(min_length=32, max_length=128)
    code_challenge: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


@router.post("/start")
async def start(body: StartRequest):
    client_id, _ = require_client(body.provider)
    query = {
        "client_id": client_id,
        "redirect_uri": redirect_uri(body.provider),
        "response_type": "code",
        "scope": PROVIDERS[body.provider]["scope"],
        "state": body.state,
        "code_challenge": body.code_challenge,
        "code_challenge_method": "S256",
        "prompt": "select_account",
    }
    return {"url": PROVIDERS[body.provider]["authorize"] + "?" + urlencode(query)}


async def fetch_identity(provider: str, code: str, verifier: str) -> dict:
    """Exchange the one-time code and return the person's id, verified email and preferred name."""
    client_id, client_secret = require_client(provider)
    urls = PROVIDERS[provider]
    failed = HTTPException(400, "Sign-in failed. Please try again.")
    try:
        async with httpx.AsyncClient(timeout=10, headers={"Accept": "application/json"}) as http:
            token = await http.post(
                urls["token"],
                data={
                    "grant_type": "authorization_code",
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "code": code,
                    "code_verifier": verifier,
                    "redirect_uri": redirect_uri(provider),
                },
            )
            access = token.json().get("access_token") if token.is_success else None
            if not access:
                raise failed
            bearer = {"Authorization": f"Bearer {access}"}
            profile = (await http.get(urls["profile"], headers=bearer)).raise_for_status().json()
            if provider == "google":
                subject, name = profile.get("sub"), None
                email = profile.get("email") if profile.get("email_verified") is True else None
            else:
                subject, name = profile.get("id"), profile.get("login")
                listed = (await http.get(urls["emails"], headers=bearer)).raise_for_status().json()
                email = next((e["email"] for e in listed if e.get("primary") and e.get("verified")), None)
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
        raise failed
    if not subject:
        raise failed
    if not email or len(email) > 254:
        raise HTTPException(409, "Your account there has no verified email address.")
    email = email.lower()
    return {"key": f"{provider}:{subject}", "email": email, "name": name or email.split("@")[0]}


async def connect(identity: dict, user: dict) -> None:
    try:
        await identities.insert_one({"_id": identity["key"], "user_id": user["_id"], "created_at": now()})
    except DuplicateKeyError:
        owner = await identities.find_one({"_id": identity["key"]})
        if not owner or owner["user_id"] != user["_id"]:
            raise HTTPException(409, "That sign-in is already connected to another account.")


async def create_user(identity: dict) -> dict | None:
    """Return the new account, or None when the email is already registered."""
    base = re.sub(r"[^a-z0-9_.-]", "", identity["name"].lower()).lstrip("_.-")[:32]
    base = base if len(base) >= 2 else "user"
    # No usable password exists until the person sets one through Forgot password.
    unusable = await run_in_threadpool(hash_password, secrets.token_urlsafe(48))
    for attempt in range(6):
        user = {
            "username": base if not attempt else f"{base}-{secrets.token_hex(3)}",
            "email": identity["email"],
            "email_verified": True,
            "password_hash": unusable,
            "created_at": now(),
            "terms_accepted_at": now(),
            **new_account(),
        }
        try:
            await mongo_client.users.insert_one(user)
            return user
        except DuplicateKeyError:
            if await mongo_client.users.find_one({"email": identity["email"]}, {"_id": 1}):
                return None
    raise HTTPException(503, "Could not create your account. Please try again.")


class CallbackRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    provider: Provider
    code: str = Field(min_length=1, max_length=2048)
    code_verifier: str = Field(pattern=r"^[A-Za-z0-9_-]{43,128}$")
    terms: bool = False  # Needed only when this sign-in would create an account.


@router.post("/callback")
async def callback(body: CallbackRequest, request: Request):
    identity = await fetch_identity(body.provider, body.code, body.code_verifier)
    known = await identities.find_one({"_id": identity["key"]})
    if known:
        user = await mongo_client.users.find_one({"_id": known["user_id"]})
        if user:
            return session(user)
        await identities.delete_one({"_id": identity["key"]})  # The account was removed.

    user = await mongo_client.users.find_one({"email": identity["email"]})
    if not user:
        if not body.terms:
            return {"terms_required": True}
        await throttle("signup", source_of(request), 20)
        user = await create_user(identity)
        if user:
            await connect(identity, user)
            return session(user)
        user = await mongo_client.users.find_one({"email": identity["email"]})
    if user.get("email_verified") is True:
        # The owner of this inbox already proved it is theirs, so both sign-ins are the same person.
        await connect(identity, user)
        return session(user)

    token = secrets.token_urlsafe(32)
    await links.insert_one(
        {
            "_id": digest(token),
            "identity": identity,
            "user_id": user["_id"],
            "expires": now() + timedelta(minutes=10),
        }
    )
    return {"link_token": token}


class LinkRequest(Credentials):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=20, max_length=128)


@router.post("/link")
async def link(body: LinkRequest):
    pending = await links.find_one({"_id": digest(body.token), "expires": {"$gt": now()}})
    user = await mongo_client.users.find_one({"_id": pending["user_id"]}) if pending else None
    if not user:
        raise HTTPException(400, "This request has expired. Start again from the login page.")
    await throttle("login", user["username"], 12)
    if not await run_in_threadpool(verify_password, body.password, user["password_hash"]):
        raise HTTPException(401, "Incorrect password.")
    if not (await links.delete_one({"_id": pending["_id"]})).deleted_count:
        raise HTTPException(400, "This request has expired. Start again from the login page.")
    await connect(pending["identity"], user)
    if user["email"] == pending["identity"]["email"]:
        await mongo_client.users.update_one({"_id": user["_id"]}, {"$set": {"email_verified": True}})
    return session(user)
