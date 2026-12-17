import hashlib
import json
from datetime import timedelta
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from backend.auth.deps import get_current_user, get_user_by_api_key
from backend.billing import now
from backend.mongo_util.mongo_client import mongo_client, normalize_project_name
from backend.schemas.evaluate import EvaluationResponse

router = APIRouter()
approvals = mongo_client.db.approvals


class Resolution(BaseModel):
    decision: Literal["approved", "rejected"]
    note: str = Field(default="", max_length=500)


async def review_call(username, project, request, policy, rules):
    # Binding includes the entire policy snapshot. A subsequent block always wins.
    binding = [username, project, request.agent_id, request.tool_name, request.arguments, rules]
    digest = hashlib.sha256(json.dumps(binding, sort_keys=True, allow_nan=False).encode()).hexdigest()
    at = now()
    if request.approval_id:
        query = {
            "username": username,
            "id": request.approval_id,
            "digest": digest,
            "status": "approved",
            "expires_at": {"$gt": at},
        }
        claimed = await approvals.update_one(query, {"$set": {"status": "used", "used_at": at}})
        if claimed.modified_count:
            return EvaluationResponse(action="allow", reason="One-time human approval consumed.")
        return EvaluationResponse(action="block", reason="No active approval for this exact action.")

    approval_id = uuid4().hex
    await approvals.insert_one(
        {
            "id": approval_id,
            "username": username,
            "digest": digest,
            "project": project,
            "agent": request.agent_id,
            "tool": request.tool_name,
            "arguments": request.arguments,
            "policy": policy.matched_policy,
            "reason": policy.message,
            "status": "pending",
            "created_at": at,
            "expires_at": at + timedelta(minutes=30),
        }
    )
    # Older SDKs only understand block, allow, and cache_hit.
    return EvaluationResponse(
        action="block", reason=f"Human approval required. {policy.message}", approval_id=approval_id
    )


@router.get("")
async def queue(project: str | None = None, summary: bool = False, user: dict = Depends(get_current_user)):
    query = {"username": user["username"]}
    if project and project != "all":
        query["project"] = normalize_project_name(project)
    pending = {**query, "status": "pending", "expires_at": {"$gt": now()}}
    if summary:
        return {"pending": await approvals.count_documents(pending)}
    projection = {"_id": 0, "digest": 0, "username": 0}
    items = await approvals.find(pending, projection).sort("created_at", 1).to_list(length=25)
    await approvals.update_many(
        {**query, "status": {"$in": ["pending", "approved"]}, "expires_at": {"$lte": now()}},
        {"$set": {"status": "expired"}},
    )
    history = (
        await approvals.find({**query, "status": {"$ne": "pending"}}, projection)
        .sort("created_at", -1)
        .to_list(length=25)
    )
    return {"pending": await approvals.count_documents(pending), "items": items, "history": history}


@router.post("/{approval_id}")
async def decide(approval_id: str, body: Resolution, user: dict = Depends(get_current_user)):
    at = now()
    query = {"username": user["username"], "id": approval_id, "status": "pending", "expires_at": {"$gt": at}}
    result = await approvals.update_one(
        query,
        {
            "$set": {
                "status": body.decision,
                "reviewer": user["username"],
                "decided_at": at,
                "note": body.note,
            }
        },
    )
    if not result.modified_count:
        raise HTTPException(409, "Approval expired, already decided, or unavailable.")
    return {"status": body.decision}


@router.get("/{approval_id}")
async def approval_status(approval_id: str, username: str = Depends(get_user_by_api_key)):
    item = await approvals.find_one({"username": username, "id": approval_id}, {"status": 1, "expires_at": 1})
    if not item:
        raise HTTPException(404, "No such approval.")
    status = item["status"]
    if status in ("pending", "approved") and item["expires_at"] <= now().replace(tzinfo=None):
        status = "expired"
    return {"status": status}
