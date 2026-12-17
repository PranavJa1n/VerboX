import hashlib
import hmac
import os
import secrets
import time
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from backend.core.config import load_central_env

load_central_env()


def secret(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if len(value) < 32 or value.startswith("dev_fallback"):
        raise RuntimeError(f"Configure {name} with at least 32 random characters")
    return value


JWT_SECRET = secret("JWT_SECRET")
API_KEY_PEPPER = secret("API_KEY_PEPPER")
if JWT_SECRET == API_KEY_PEPPER:
    raise RuntimeError("Use independent JWT and API key secrets")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = 12


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode(), password_hash.encode())


def create_access_token(username: str, user_id: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": username,
            "uid": user_id,
            "jti": secrets.token_hex(16),
            "iss": "verbox",
            "aud": "dashboard",
            "iat": now,
            "exp": now + timedelta(hours=JWT_EXPIRE_HOURS),
        },
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )


def decode_access_token(token: str) -> dict:
    return jwt.decode(
        token,
        JWT_SECRET,
        algorithms=[JWT_ALGORITHM],
        issuer="verbox",
        audience="dashboard",
        options={"require": ["exp", "sub", "iat", "uid", "jti"]},
    )


def hash_api_key(raw_key: str) -> str:
    return hmac.new(API_KEY_PEPPER.encode(), raw_key.encode(), hashlib.sha256).hexdigest()


def previous_api_key_hash(raw_key: str) -> str | None:
    """Allow a time-limited rotation of runtime keys only."""
    previous = os.environ.get("PREVIOUS_API_KEY_PEPPER")
    try:
        deadline = int(os.environ.get("KEY_MIGRATION_UNTIL", "0"))
    except ValueError:
        return None
    if not previous or time.time() >= deadline:
        return None
    return hmac.new(previous.encode(), raw_key.encode(), hashlib.sha256).hexdigest()


def generate_api_key() -> tuple[str, str, str]:
    raw_key = f"vbx_live_{secrets.token_hex(24)}"
    return raw_key, hash_api_key(raw_key), f"{raw_key[:16]}..."
