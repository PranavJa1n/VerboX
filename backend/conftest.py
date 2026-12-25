"""Tests never inherit the application database, Redis credentials or cloud keys."""

import os
import secrets
from uuid import uuid4

os.environ.update(
    JWT_SECRET=secrets.token_hex(32),
    API_KEY_PEPPER=secrets.token_hex(32),
    PREVIOUS_API_KEY_PEPPER="",
    KEY_MIGRATION_UNTIL="0",
    VERBOX_ADMIN_USER_IDS="",
    PROXY_SECRET="",
    REDIS_HOST="127.0.0.1",
    REDIS_PORT="6398",
    MONGO_URI="mongodb://127.0.0.1:" + str(int(os.getenv("VERBOX_TEST_MONGO_PORT", "27017"))),
    MONGODB_DB_NAME="test_verbox_" + uuid4().hex,
    AZURE_OPENAI_ENDPOINT="http://127.0.0.1:1/",
    AZURE_OPENAI_API_KEY_JD="test",
    AZURE_OPENAI_API_KEY_CD="test",
    VERBOX_KEY="",
    VERBOX_POLICY_KEY="",
    VERBOX_BACKEND_URL="http://127.0.0.1:1/api/v1",
)
