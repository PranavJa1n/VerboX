import asyncio
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from backend.auth.deps import policy_writer, get_current_user, get_username_from_jwt_or_api_key
from backend.mongo_util.mongo_client import mongo_client, normalize_project_name
from backend.policy.schema import PolicyRule

router = APIRouter()


class CreateProjectRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=60, description="Project name (e.g. 'pixos', 'troy')")


class UpsertProjectRulesRequest(BaseModel):
    rules: list[dict] = Field(max_length=200, description="List of YAML policy rule dicts")


def _timestamp(value) -> str:
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value)
        except ValueError:
            return ""
    if not isinstance(value, datetime):
        return ""
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat(timespec="milliseconds")


async def _historical_projects(collection, username: str, timestamp):
    cursor = await collection.aggregate(
        [
            {"$match": {"username": username}},
            {"$group": {"_id": "$project", "last": {"$max": timestamp}}},
        ]
    )
    return [(doc["_id"], doc["last"]) async for doc in cursor]


@router.get("")
@router.get("/")
async def list_projects(user: dict = Depends(get_current_user)):
    username = user["username"]
    scope = {"username": username}
    created: dict[str, str] = {}
    activity: dict[str, str] = {}
    async for doc in mongo_client.projects.find(scope, {"name": 1, "created_at": 1, "last_request_at": 1}):
        name = doc.get("name")
        if name and name != "all":
            created[name] = _timestamp(doc.get("created_at"))
            activity[name] = _timestamp(doc.get("last_request_at"))

    if any(activity.values()):
        # Server-recorded traffic supersedes legacy timestamps (including client clock skew).
        # Keep projects that predate the projects collection discoverable.
        names = await asyncio.gather(
            mongo_client.traces.distinct("project", scope),
            mongo_client.verdicts.distinct("project", scope),
        )
        for group in names:
            for raw in group:
                created.setdefault(normalize_project_name(raw), "")
    else:
        # Existing accounts may have requests recorded only as traces, decisions or reviews.
        history = await asyncio.gather(
            _historical_projects(mongo_client.traces, username, {"$ifNull": ["$end_time", "$start_time"]}),
            _historical_projects(mongo_client.verdicts, username, "$evaluated_at"),
            _historical_projects(mongo_client.db.approvals, username, "$created_at"),
        )
        for group in history:
            for raw, at in group:
                name = normalize_project_name(raw)
                created.setdefault(name, "")
                activity[name] = max(activity.get(name, ""), _timestamp(at))

    created.pop("all", None)
    ordered = sorted(created, key=lambda name: (activity.get(name, ""), created[name], name), reverse=True)
    return {
        "items": [{"name": name, "created_at": created[name]} for name in ordered],
        "recent_project": ordered[0] if ordered and activity.get(ordered[0]) else None,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_project(req: CreateProjectRequest, user: dict = Depends(get_current_user)):
    username = user["username"]
    name = normalize_project_name(req.name)
    if name == "all":
        raise HTTPException(status_code=400, detail="'all' is reserved")

    existing = await mongo_client.projects.find_one({"username": username, "name": name})
    if existing:
        raise HTTPException(status_code=409, detail=f"Project '{name}' already exists")

    now = datetime.now(timezone.utc)
    await mongo_client.projects.insert_one(
        {
            "username": username,
            "name": name,
            "created_at": now,
        }
    )
    return {"name": name, "created_at": now.isoformat()}


@router.get("/{project}/rules")
async def get_project_rules(
    project: str,
    username: str = Depends(get_username_from_jwt_or_api_key),
):
    name = normalize_project_name(project)
    rules = await mongo_client.get_project_rules(username, name)
    return {"project": name, "count": len(rules), "rules": rules}


@router.put("/{project}/rules")
async def put_project_rules(
    project: str,
    req: UpsertProjectRulesRequest,
    username: str = Depends(policy_writer),
):
    for rule_dict in req.rules:
        try:
            PolicyRule.form_dict(rule_dict)
        except ValueError as exc:
            raise HTTPException(
                status_code=400, detail="Invalid policy rule. Check action, operator and fields."
            ) from exc

    name = await mongo_client.save_project_rules(username, project, req.rules)
    return {"project": name, "count": len(req.rules), "status": "updated"}
