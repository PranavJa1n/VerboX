import os
from datetime import datetime, timezone
from backend.billing import initialize_balance
from typing import Optional
from bson import ObjectId
from fastapi import Depends, Header, HTTPException, status
import jwt

from backend.auth.security import decode_access_token, hash_api_key, previous_api_key_hash
from backend.mongo_util.mongo_client import mongo_client


# Accounts that last accepted the terms before this moment are asked again in the dashboard.
# After an important change to /terms or /privacy, set it to the release time in UTC.
TERMS_UPDATED = datetime(2026, 12, 25, tzinfo=timezone.utc)


def configured_admin_ids() -> set[str]:
    return {
        value.strip().lower()
        for value in os.getenv("VERBOX_ADMIN_USER_IDS", "").split(",")
        if ObjectId.is_valid(value.strip())
    }


def has_admin_access(account: dict) -> bool:
    # An empty deployment allowlist remains the emergency switch for all admin access.
    configured = configured_admin_ids()
    return bool(configured) and (str(account["_id"]) in configured or account.get("portal_admin") is True)


async def get_current_user(authorization: Optional[str] = Header(default=None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header",
        )

    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = decode_access_token(token)
        username = payload.get("sub")
        if not username:
            raise ValueError("Missing subject")
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    if await mongo_client.db.revoked_sessions.find_one({"_id": payload["jti"]}, {"_id": 1}):
        raise HTTPException(401, "Session has ended.")

    user = await mongo_client.users.find_one(
        {"username": username},
        {
            "username": 1,
            "email": 1,
            "api_key_prefix": 1,
            "policy_key_prefix": 1,
            "credits": 1,
            "portal_admin": 1,
            "password_changed_at": 1,
            "terms_accepted_at": 1,
        },
    )
    if not user or str(user["_id"]) != payload["uid"]:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    changed = user.get("password_changed_at")
    # A password reset signs out every session issued before it.
    if changed and payload["iat"] < int(changed.replace(tzinfo=timezone.utc).timestamp()):
        raise HTTPException(401, "Your password was changed. Log in again.")

    if "credits" not in user:
        await initialize_balance(username)
        user = await mongo_client.users.find_one({"username": username})
    accepted = user.get("terms_accepted_at")
    return {
        "is_admin": has_admin_access(user),
        "terms_due": not accepted or accepted.replace(tzinfo=timezone.utc) < TERMS_UPDATED,
        "credits": user["credits"],
        "username": user["username"],
        "email": user["email"],
        "policy_key_prefix": user.get("policy_key_prefix"),
        "api_key_prefix": user.get("api_key_prefix"),
    }


async def admin(user: dict = Depends(get_current_user)):
    if not user["is_admin"]:
        raise HTTPException(403, "Administrator access required")
    return user


async def get_user_by_api_key(
    x_api_key: Optional[str] = Header(default=None, alias="X-API-Key"),
) -> str:
    if not x_api_key or len(x_api_key) > 128:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing X-API-Key header",
        )

    raw_key = x_api_key.strip()
    key_hash = hash_api_key(raw_key)
    fields = {"username": 1, "credits": 1}
    user = await mongo_client.users.find_one({"api_key_hash": key_hash}, fields)
    if not user and (previous := previous_api_key_hash(raw_key)):
        # Match the active digest atomically so a concurrent rotation cannot revive a revoked key.
        user = await mongo_client.users.find_one_and_update(
            {"api_key_hash": previous}, {"$set": {"api_key_hash": key_hash}}, projection=fields
        )
        if not user:
            # A concurrent request may have completed the migration first.
            user = await mongo_client.users.find_one({"api_key_hash": key_hash}, fields)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )

    if "credits" not in user:
        await initialize_balance(user["username"])
    return user["username"]


async def get_username_from_jwt_or_api_key(
    authorization: Optional[str] = Header(default=None),
    x_api_key: Optional[str] = Header(default=None, alias="X-API-Key"),
) -> str:
    if x_api_key:
        return await get_user_by_api_key(x_api_key=x_api_key)
    if authorization:
        user = await get_current_user(authorization=authorization)
        return user["username"]
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Missing X-API-Key or Authorization header",
    )


async def policy_writer(
    authorization: Optional[str] = Header(default=None),
    x_api_key: Optional[str] = Header(default=None, alias="X-API-Key"),
) -> str:
    if authorization:
        return (await get_current_user(authorization))["username"]
    if x_api_key and len(x_api_key) <= 128:
        user = await mongo_client.users.find_one(
            {"policy_key_hash": hash_api_key(x_api_key.strip())}, {"username": 1}
        )
        if user:
            return user["username"]
    raise HTTPException(403, "Policy updates require a policy key or dashboard session.")
