import asyncio
import os
import re
from datetime import datetime, timezone
from pymongo import AsyncMongoClient
from backend.core.config import load_central_env

load_central_env()


def normalize_project_name(project: str | None) -> str:
    raw = (project or "default").strip().lower()
    cleaned = re.sub(r"[^a-z0-9_-]+", "-", raw).strip("-")
    return cleaned or "default"


class MongoClient:
    def __init__(self):
        # Load the complete URI from the environment, defaulting to a local instance if missing
        self.uri = os.getenv("MONGO_URI", "mongodb://localhost:27017")
        self.db_name = os.getenv("MONGODB_DB_NAME", "verbox")

        # Instantiate the async client
        self.client = AsyncMongoClient(self.uri)

        # Map the database and collections
        self.db = self.client[self.db_name]
        self.traces = self.db["traces"]
        self.verdicts = self.db["verdicts"]
        self.users = self.db["users"]
        self.projects = self.db["projects"]
        self.policies = self.db["policies"]

    async def prepare_indexes(self):
        await self.users.create_index("username", unique=True)
        await self.users.create_index("email", unique=True)
        await self.users.create_index("api_key_hash")
        await self.users.create_index("policy_key_hash")
        await self.users.create_index("credit_request.created_at")
        await self.db.revoked_sessions.create_index("expires", expireAfterSeconds=0)
        await self.db.auth_limits.create_index("expires", expireAfterSeconds=0)
        await self.db.password_resets.create_index("expires", expireAfterSeconds=0)
        await self.db.password_resets.create_index("user_id")
        await self.db.identity_links.create_index("expires", expireAfterSeconds=0)
        await self.db.signups.create_index("expires", expireAfterSeconds=0)
        await self.projects.create_index([("username", 1), ("name", 1)], unique=True)
        await self.policies.create_index([("username", 1), ("project", 1)], unique=True)
        await self.verdicts.create_index([("username", 1), ("evaluated_at", -1)])
        await self.traces.create_index([("username", 1), ("project", 1), ("trace_id", 1)])
        await self.db.human_labels.create_index([("username", 1), ("verdict_id", 1)])
        await self.db.approvals.create_index([("username", 1), ("created_at", -1)])

    async def ensure_project(self, username: str, project: str | None, *, tool_request: bool = False) -> str:
        name = normalize_project_name(project)
        at = datetime.now(timezone.utc)
        update = {"$setOnInsert": {"username": username, "name": name, "created_at": at}}
        # Activity belongs to agent traffic, never to dashboard polling or policy edits.
        # Keep the latest server timestamp even when concurrent writes arrive out of order.
        if tool_request:
            update["$max"] = {"last_request_at": at}
        await self.projects.update_one(
            {"username": username, "name": name},
            update,
            upsert=True,
        )
        return name

    async def save_project_rules(self, username: str, project: str | None, rules: list[dict]) -> str:
        name = await self.ensure_project(username, project)
        await self.policies.update_one(
            {"username": username, "project": name},
            {
                "$set": {
                    "username": username,
                    "project": name,
                    "rules": rules,
                    "updated_at": datetime.now(timezone.utc),
                }
            },
            upsert=True,
        )
        return name

    async def get_project_rules(self, username: str, project: str | None) -> list[dict]:
        name = normalize_project_name(project)
        doc = await self.policies.find_one({"username": username, "project": name})
        if not doc:
            return []
        return doc.get("rules", [])

    async def close(self) -> None:
        await self.client.close()
        print("Successfully Connection Closed!")

    async def ping(self) -> None:
        # A simple ping command to verify the connection works
        await self.client.admin.command("ping")
        print("Connected Successfully to Cosmos/Mongo DB!")
        await self.close()

    async def save_span(self, span_data: dict) -> None:
        await self.traces.insert_one(span_data)

    async def save_verdict(self, verdict_data: dict) -> None:
        await self.verdicts.insert_one(verdict_data)

    async def get_spans_by_trace(
        self, trace_id: str, username: str | None = None, project: str | None = None
    ) -> list[dict]:
        """Fetches all spans for a given trace_id (optionally scoped to username)."""
        query: dict = {"trace_id": trace_id}
        if username:
            query["username"] = username
        if project is not None:
            query["project"] = project if project != "default" else {"$in": ["default", None]}
        cursor = self.traces.find(query).sort("start_time", 1)
        spans = await cursor.to_list(length=100)
        for s in spans:
            s.pop("_id", None)
        return spans


# Singleton client instance
mongo_client = MongoClient()

if __name__ == "__main__":
    obj = MongoClient()
    asyncio.run(obj.ping())
