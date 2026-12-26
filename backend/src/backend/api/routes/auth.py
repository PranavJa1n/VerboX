import hmac
import secrets
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from typing import Literal

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from backend.auth.deps import admin, configured_admin_ids, get_current_user
from backend.auth.mailer import send_signup_code
from backend.auth.security import decode_access_token
from backend.auth.security import create_access_token, generate_api_key, hash_password, verify_password
from backend.auth.source import source_of
from backend.billing import new_account, now
from backend.mongo_util.mongo_client import mongo_client

router = APIRouter()
signups = mongo_client.db.signups  # Sign-ups waiting for their email code.
CODE_LIFETIME = timedelta(minutes=15)
CODE_ATTEMPTS = 5
CODE_SENDS = 5
RESEND_WAIT = timedelta(seconds=30)
TAKEN = "Username or email already registered"
EXPIRED = "This sign-up has expired. Please start again."
# Equal bcrypt work even when the identifier is unknown.
DUMMY_HASH = hash_password("unusable")


class Credentials(BaseModel):
    password: str = Field(min_length=1, max_length=72)

    @field_validator("password")
    @classmethod
    def bcrypt_length(cls, value):
        if len(value.encode()) > 72:
            raise ValueError("Password exceeds 72 bytes")
        return value


class SignupRequest(Credentials):
    username: str = Field(min_length=2, max_length=40, pattern=r"^[A-Za-z0-9][A-Za-z0-9_.-]*$")
    email: EmailStr = Field(max_length=254)
    password: str = Field(min_length=12, max_length=72)
    terms: Literal[True]  # The person accepted the Terms and Privacy policy.


class LoginRequest(Credentials):
    identifier: str = Field(min_length=1, max_length=254)


async def throttle(scope: str, key: str, limit: int):
    at = now()
    bucket = int(at.timestamp()) // 900
    digest = sha256(key.encode()).hexdigest()
    row = await mongo_client.db.auth_limits.find_one_and_update(
        {"_id": f"{scope}:{bucket}:{digest}"},
        {"$inc": {"attempts": 1}, "$setOnInsert": {"expires": at + timedelta(minutes=30)}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    if row["attempts"] > limit:
        raise HTTPException(429, "Too many attempts. Try again in 15 minutes.")


def session(user):
    return {
        "access_token": create_access_token(user["username"], str(user["_id"])),
        "token_type": "bearer",
        "user": {key: user.get(key) for key in ("username", "email", "api_key_prefix", "credits")},
    }


async def ensure_available(username: str, email: str):
    if await mongo_client.users.find_one({"$or": [{"username": username}, {"email": email}]}, {"_id": 1}):
        raise HTTPException(409, TAKEN)


def code_digest(token: str, code: str) -> str:
    # Only the browser holds the token, so a copy of the database cannot be used to guess the code.
    return sha256(f"{token}:{code}".encode()).hexdigest()


async def send_code(token: str, email: str, username: str):
    """Replace the code of a pending signup with a new one and email it."""
    await throttle("signup-email", email, 6)
    code = f"{secrets.randbelow(1_000_000):06d}"
    at = now()
    await signups.update_one(
        {"_id": sha256(token.encode()).hexdigest()},
        {
            "$set": {"code": code_digest(token, code), "attempts": 0, "sent_at": at, "expires": at + CODE_LIFETIME},
            "$inc": {"sends": 1},
        },
    )
    if not await send_signup_code(email, username, code):
        raise HTTPException(503, "We could not send your code. Please try again shortly.")


@router.post("/signup", status_code=202)
async def signup(req: SignupRequest, request: Request):
    """Email a code. The account and its credits exist only after the code comes back."""
    await throttle("signup", source_of(request), 20)
    username, email = req.username.lower(), req.email.lower()
    await ensure_available(username, email)
    token = secrets.token_urlsafe(32)
    at = now()
    await signups.insert_one(
        {
            "_id": sha256(token.encode()).hexdigest(),
            "username": username,
            "email": email,
            "password_hash": await run_in_threadpool(hash_password, req.password),
            "terms_accepted_at": at,
            "sends": 0,
            "expires": at + CODE_LIFETIME,
        }
    )
    await send_code(token, email, username)
    return {"verify_token": token, "email": email}


class SignupToken(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=20, max_length=128)


class SignupCode(SignupToken):
    code: str = Field(pattern=r"^[0-9]{6}$")


@router.post("/signup/verify", status_code=201)
async def verify_signup(body: SignupCode, request: Request):
    await throttle("signup-verify", source_of(request), 60)
    # Count the attempt before comparing, so parallel guesses cannot exceed the limit.
    pending = await signups.find_one_and_update(
        {"_id": sha256(body.token.encode()).hexdigest(), "expires": {"$gt": now()}},
        {"$inc": {"attempts": 1}},
        return_document=ReturnDocument.AFTER,
    )
    if not pending:
        raise HTTPException(410, EXPIRED)
    if pending["attempts"] > CODE_ATTEMPTS:
        raise HTTPException(429, "Too many wrong codes. Send a new code to continue.")
    if not hmac.compare_digest(pending["code"], code_digest(body.token, body.code)):
        raise HTTPException(400, "That code is not right. Check the latest email and try again.")
    if not (await signups.delete_one({"_id": pending["_id"]})).deleted_count:
        raise HTTPException(410, EXPIRED)
    user = {
        "username": pending["username"],
        "email": pending["email"],
        "email_verified": True,
        "password_hash": pending["password_hash"],
        "created_at": now(),
        "terms_accepted_at": pending["terms_accepted_at"],
        **new_account(),
    }
    try:
        await mongo_client.users.insert_one(user)
    except DuplicateKeyError:
        raise HTTPException(409, TAKEN)
    return session(user)


@router.post("/signup/resend")
async def resend_signup_code(body: SignupToken):
    pending = await signups.find_one(
        {"_id": sha256(body.token.encode()).hexdigest(), "expires": {"$gt": now()}}
    )
    if not pending:
        raise HTTPException(410, EXPIRED)
    if pending["sends"] >= CODE_SENDS:
        raise HTTPException(429, "No more codes for this sign-up. Please start again.")
    if now() - pending["sent_at"].replace(tzinfo=timezone.utc) < RESEND_WAIT:
        raise HTTPException(429, "Please wait 30 seconds before asking for another code.")
    await send_code(body.token, pending["email"], pending["username"])
    return {"email": pending["email"]}


@router.post("/login")
async def login(req: LoginRequest, request: Request):
    ident = req.identifier.strip().lower()
    await throttle("login", ident, 12)
    await throttle("source", source_of(request), 120)
    user = await mongo_client.users.find_one({"$or": [{"username": ident}, {"email": ident}]})
    matches = await run_in_threadpool(
        verify_password, req.password, user["password_hash"] if user else DUMMY_HASH
    )
    if not user or not matches:
        raise HTTPException(401, "Invalid credentials")
    return session(user)


@router.get("/me")
async def me(user: dict = Depends(get_current_user)):
    return user


class TermsAcceptance(BaseModel):
    model_config = ConfigDict(extra="forbid")
    terms: Literal[True]


@router.post("/terms")
async def accept_terms(_: TermsAcceptance, user: dict = Depends(get_current_user)):
    await mongo_client.users.update_one(
        {"username": user["username"]}, {"$set": {"terms_accepted_at": now()}}
    )
    return {"terms_due": False}


class AdminRoleChange(Credentials):
    model_config = ConfigDict(extra="forbid")
    user_id: str = Field(pattern=r"^[a-f0-9]{24}$")
    role: Literal["admin", "member"]
    version: int = Field(strict=True, ge=0, le=2_147_483_647)


@router.post("/admin-role")
async def change_admin_role(body: AdminRoleChange, request: Request, user: dict = Depends(admin)):
    if body.user_id in configured_admin_ids():
        raise HTTPException(403, "Deployment-managed admins cannot be changed in the portal.")
    actor = await mongo_client.users.find_one({"username": user["username"]}, {"password_hash": 1})
    if not actor or str(actor["_id"]) == body.user_id:
        raise HTTPException(403, "You cannot change your own admin access.")
    await throttle("admin-role", str(actor["_id"]), 12)
    if not await run_in_threadpool(verify_password, body.password, actor["password_hash"]):
        raise HTTPException(403, "Your password is incorrect.")

    # Recheck the session and access after the password check. Role changes apply
    # to existing sessions, including a second admin working in another tab.
    await admin(await get_current_user(request.headers.get("authorization")))
    grant = body.role == "admin"
    event = {
        "actor_id": str(actor["_id"]),
        "actor": user["username"],
        "at": now(),
        "role": body.role,
        "version": body.version + 1,
    }
    # Only change the exact account and revision the admin confirmed. Store the
    # history atomically with the role so retries cannot duplicate an event.
    result = await mongo_client.users.update_one(
        {
            "_id": ObjectId(body.user_id),
            "admin_version": body.version if body.version else {"$in": [None, 0]},
            "portal_admin": {"$ne": True} if grant else True,
        },
        {
            "$set": {"portal_admin": grant, "admin_version": event["version"]},
            "$push": {"admin_history": event},
        },
    )
    if not result.modified_count:
        raise HTTPException(409, "The account or role has changed. Refresh the directory and try again.")
    return {"role": body.role, "version": event["version"]}


class PortalSignal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    phase: Literal["start", "pulse", "stop"]


@router.post("/activity")
async def portal_activity(signal: PortalSignal, user: dict = Depends(get_current_user)):
    # One clock per account across all windows. Only the server measures duration.
    # Pulses normally arrive every 20s. Discard gaps after suspended tabs or lost connections.
    at = now()
    elapsed = {"$subtract": [at, {"$ifNull": ["$portal_clock_at", at]}]}
    increment = (
        0
        if signal.phase == "start"
        else {
            "$cond": [
                {"$and": [{"$gte": [elapsed, 0]}, {"$lte": [elapsed, 45_000]}]},
                elapsed,
                0,
            ]
        }
    )
    await mongo_client.users.update_one(
        {
            "username": user["username"],
            "$or": [{"portal_last_at": {"$exists": False}}, {"portal_last_at": {"$lte": at}}],
        },
        [
            {
                "$set": {
                    "portal_active_ms": {"$add": [{"$ifNull": ["$portal_active_ms", 0]}, increment]},
                    "portal_last_at": at,
                    "portal_clock_at": "$$REMOVE" if signal.phase == "stop" else at,
                }
            }
        ],
    )
    return {"ok": True}


@router.post("/api-key")
async def create_or_rotate_api_key(user: dict = Depends(get_current_user)):
    raw_key, key_hash, prefix = generate_api_key()
    await mongo_client.users.update_one(
        {"username": user["username"]},
        {"$set": {"api_key_hash": key_hash, "api_key_prefix": prefix}},
    )
    return {"api_key": raw_key, "api_key_prefix": prefix}


@router.post("/policy-key")
async def create_policy_key(user: dict = Depends(get_current_user)):
    raw, digest, prefix = generate_api_key()
    await mongo_client.users.update_one(
        {"username": user["username"]},
        {"$set": {"policy_key_hash": digest, "policy_key_prefix": prefix}},
    )
    return {"api_key": raw, "api_key_prefix": prefix}


@router.post("/logout")
async def logout(request: Request, user: dict = Depends(get_current_user)):
    token = request.headers["authorization"].split(" ", 1)[1].strip()
    payload = decode_access_token(token)
    await mongo_client.db.revoked_sessions.update_one(
        {"_id": payload["jti"]},
        {"$setOnInsert": {"expires": datetime.fromtimestamp(payload["exp"], timezone.utc)}},
        upsert=True,
    )
    return {"ok": True}
