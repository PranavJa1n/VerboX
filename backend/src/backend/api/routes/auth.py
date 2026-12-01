from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from backend.auth.deps import get_current_user
from backend.auth.security import (
    create_access_token,
    generate_api_key,
    hash_password,
    verify_password,
)
from backend.mongo_util.mongo_client import mongo_client

router = APIRouter()


class SignupRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=40)
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=6)


class LoginRequest(BaseModel):
    identifier: str = Field(..., description="Username or email")
    password: str


@router.post("/signup", status_code=status.HTTP_201_CREATED)
async def signup(req: SignupRequest):
    username = req.username.strip().lower()
    email = req.email.strip().lower()

    existing = await mongo_client.users.find_one(
        {"$or": [{"username": username}, {"email": email}]}
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username or email already registered",
        )

    user_doc = {
        "username": username,
        "email": email,
        "password_hash": hash_password(req.password),
        "api_key_hash": None,
        "api_key_prefix": None,
        "created_at": datetime.now(timezone.utc),
    }
    await mongo_client.users.insert_one(user_doc)

    token = create_access_token(username=username, email=email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "username": username,
            "email": email,
            "api_key_prefix": None,
        },
    }


@router.post("/login")
async def login(req: LoginRequest):
    ident = req.identifier.strip().lower()
    user = await mongo_client.users.find_one(
        {"$or": [{"username": ident}, {"email": ident}]}
    )
    if not user or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    token = create_access_token(username=user["username"], email=user["email"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "username": user["username"],
            "email": user["email"],
            "api_key_prefix": user.get("api_key_prefix"),
        },
    }


@router.get("/me")
async def me(user: dict = Depends(get_current_user)):
    return user


@router.post("/api-key")
async def create_or_rotate_api_key(user: dict = Depends(get_current_user)):
    raw_key, key_hash, prefix = generate_api_key()
    await mongo_client.users.update_one(
        {"username": user["username"]},
        {"$set": {"api_key_hash": key_hash, "api_key_prefix": prefix}},
    )
    return {
        "api_key": raw_key,
        "api_key_prefix": prefix,
    }
