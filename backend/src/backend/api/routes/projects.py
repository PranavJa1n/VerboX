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


@router.get("")
@router.get("/")
async def list_projects(user: dict = Depends(get_current_user)):
    username = user["username"]
    docs = await mongo_client.projects.find({"username": username}).sort("created_at", 1).to_list(length=None)
    by_name: dict[str, dict] = {}
    for d in docs:
        name = d.get("name")
        if name:
            created = d.get("created_at")
            by_name[name] = {
                "name": name,
                "created_at": created.isoformat() if hasattr(created, "isoformat") else str(created or ""),
            }

    # Include any project names discovered from existing traces/verdicts
    for coll in (mongo_client.traces, mongo_client.verdicts):
        distinct_projects = await coll.distinct("project", {"username": username})
        for p in distinct_projects:
            norm = normalize_project_name(p)
            if norm not in by_name:
                by_name[norm] = {"name": norm, "created_at": ""}

    return {"items": list(by_name.values())}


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
