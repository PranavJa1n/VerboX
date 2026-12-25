"""Password recovery: emailed one-time links, and admin-issued links as a fallback.

Only a SHA-256 digest of each token is stored. A link works once, for 30 minutes,
and a newer link retires older ones. Changing the password signs out every
existing dashboard session for that account.
"""

import hashlib
import logging
import secrets
from datetime import timedelta

from bson import ObjectId
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict, Field

from backend.api.routes.auth import Credentials, throttle
from backend.auth.deps import admin, has_admin_access
from backend.auth.mailer import reset_link, send_reset_email
from backend.auth.security import hash_password, verify_password
from backend.auth.source import source_of
from backend.billing import now
from backend.mongo_util.mongo_client import mongo_client

router = APIRouter()
log = logging.getLogger("uvicorn.error")
resets = mongo_client.db.password_resets
LIFETIME = timedelta(minutes=30)
SENT = "If an account matches, we sent a reset link to its email. The link expires in 30 minutes."
INVALID = "This reset link is invalid, expired or already used. Request a new one."


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def issue(user: dict, kind: str, issued_by: str | None = None) -> str:
    token = secrets.token_urlsafe(32)
    at = now()
    # One live link per account. A newer request retires every earlier one.
    await resets.update_many(
        {"user_id": user["_id"], "used_at": None}, {"$set": {"used_at": at, "retired": True}}
    )
    await resets.insert_one(
        {
            "_id": digest(token),
            "user_id": user["_id"],
            "kind": kind,
            "issued_by": issued_by,
            "created_at": at,
            "expires": at + LIFETIME,
            "used_at": None,
        }
    )
    if issued_by:
        # Link documents expire, so keep a lasting record of admin-issued resets on the account.
        await mongo_client.users.update_one(
            {"_id": user["_id"]},
            {"$push": {"reset_history": {"$each": [{"by": issued_by, "at": at}], "$slice": -20}}},
        )
    return token


class ForgotRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    identifier: str = Field(min_length=1, max_length=254)


@router.post("/forgot-password")
async def forgot_password(body: ForgotRequest, request: Request, tasks: BackgroundTasks):
    ident = body.identifier.strip().lower()
    await throttle("forgot-source", source_of(request), 30)
    try:
        await throttle("forgot", ident, 3)
    except HTTPException:
        # Same answer either way, so the response never reveals whether an account exists.
        # Only the server log tells the outcomes apart, and it never names the account.
        log.info("Password reset not sent: too many requests for this identifier")
        return {"message": SENT}
    user = await mongo_client.users.find_one(
        {"$or": [{"username": ident}, {"email": ident}]}, {"username": 1, "email": 1}
    )
    if user:
        token = await issue(user, "email")
        tasks.add_task(send_reset_email, user["email"], user["username"], reset_link(token))
    else:
        log.info("Password reset not sent: no account matches")
    return {"message": SENT}


class ResetRequest(Credentials):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=20, max_length=128)
    password: str = Field(min_length=12, max_length=72)


@router.post("/reset-password")
async def reset_password(body: ResetRequest, request: Request):
    await throttle("reset", source_of(request), 20)
    at = now()
    link = await resets.find_one_and_update(
        {"_id": digest(body.token), "used_at": None, "expires": {"$gt": at}},
        {"$set": {"used_at": at}},
    )
    if not link:
        raise HTTPException(400, INVALID)
    password_hash = await run_in_threadpool(hash_password, body.password)
    changes = {"password_hash": password_hash, "password_changed_at": at}
    if link["kind"] == "email":
        changes["email_verified"] = True  # Only the owner of the inbox could open this link.
    result = await mongo_client.users.update_one({"_id": link["user_id"]}, {"$set": changes})
    if not result.matched_count:
        raise HTTPException(400, INVALID)
    return {"message": "Password changed. Log in with your new password."}


class AdminResetLink(Credentials):
    model_config = ConfigDict(extra="forbid")
    user_id: str = Field(pattern=r"^[a-f0-9]{24}$")


@router.post("/admin/reset-link")
async def admin_reset_link(body: AdminResetLink, user: dict = Depends(admin)):
    actor = await mongo_client.users.find_one({"username": user["username"]}, {"password_hash": 1})
    if not actor:
        raise HTTPException(401, "Session has ended.")
    await throttle("admin-reset", str(actor["_id"]), 12)
    if not await run_in_threadpool(verify_password, body.password, actor["password_hash"]):
        raise HTTPException(403, "Your password is incorrect.")
    if str(actor["_id"]) == body.user_id:
        raise HTTPException(403, "Use Forgot password on the login page for your own account.")
    target = await mongo_client.users.find_one(
        {"_id": ObjectId(body.user_id)}, {"username": 1, "email": 1, "portal_admin": 1}
    )
    if not target:
        raise HTTPException(404, "No such account.")
    if has_admin_access(target):
        # An admin-made link would let one admin take over another admin's account.
        raise HTTPException(403, "Admin accounts recover through their own email only.")
    token = await issue(target, "admin", issued_by=str(actor["_id"]))
    return {"link": reset_link(token), "username": target["username"], "expires_in_minutes": 30}
