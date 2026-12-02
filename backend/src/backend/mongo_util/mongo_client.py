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
        self.uri = os.getenv('MONGO_URI', 'mongodb://localhost:27017')
        self.db_name = os.getenv('MONGODB_DB_NAME', 'verbox')
        
        # Instantiate the async client
        self.client = AsyncMongoClient(self.uri)

        # Map the database and collections
        self.db = self.client[self.db_name]
        self.traces = self.db["traces"]
        self.verdicts = self.db["verdicts"]
        self.users = self.db["users"]
        self.projects = self.db["projects"]
        self.policies = self.db["policies"]

    async def ensure_project(self, username: str, project: str | None) -> str:
        name = normalize_project_name(project)
        await self.projects.update_one(
            {"username": username, "name": name},
            {"$setOnInsert": {"username": username, "name": name, "created_at": datetime.now(timezone.utc)}},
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
        await self.client.admin.command('ping')
        print("Connected Successfully to Cosmos/Mongo DB!")
        await self.close()

    async def save_span(self, span_data: dict) -> None:
        await self.traces.insert_one(span_data)

    async def save_verdict(self, verdict_data: dict) -> None:
        await self.verdicts.insert_one(verdict_data)

    async def get_spans_by_trace(self, trace_id: str, username: str | None = None) -> list[dict]:
        """Fetches all spans for a given trace_id (optionally scoped to username)."""
        query: dict = {"trace_id": trace_id}
        if username:
            query["username"] = username
        cursor = self.traces.find(query)
        spans = await cursor.to_list(length=None)
        for s in spans:
            s.pop("_id", None)
        return spans

# Singleton client instance
mongo_client = MongoClient()

if __name__ == '__main__':
    obj = MongoClient()
    asyncio.run(obj.ping())