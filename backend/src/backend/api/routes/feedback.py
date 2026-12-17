from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo.errors import DuplicateKeyError

from backend.auth.deps import get_current_user
from backend.billing import now
from backend.schemas.feedback import SubmitLabelRequest, SubmitLabelResponse, AgreementMetricsResponse
from backend.mongo_util.mongo_client import mongo_client
from backend.utility.human_feedback import HumanFeedbackLoop
from backend.api.routes.metrics import _with_project_filter

router = APIRouter()
feedback_loop = HumanFeedbackLoop(mongo_client=mongo_client)
labels = mongo_client.db.human_labels


def reviewable(username, project=None):
    return _with_project_filter(
        {
            "username": username,
            "verdict_type": {"$in": ["step", "contradiction"]},
            "flags.0": {"$exists": True},
        },
        project,
    )


async def find_span(v):
    if not v.get("span_id"):
        return None
    return await mongo_client.traces.find_one(
        _with_project_filter(
            {
                "username": v["username"],
                "trace_id": v["trace_id"],
                "span_id": v["span_id"],
            },
            v.get("project", "default"),
        ),
        {"_id": 0},
    )


@router.post("/label", response_model=SubmitLabelResponse)
async def submit_label(request: SubmitLabelRequest, user: dict = Depends(get_current_user)):
    username = user["username"]
    identity = {"username": username, "verdict_id": request.verdict_id}
    v = await mongo_client.verdicts.find_one({**reviewable(username), **identity})
    if not v:
        raise HTTPException(404, "No reviewable verdict found.")
    if await labels.find_one(identity, {"_id": 1}):
        raise HTTPException(409, "Already reviewed.")
    span = await find_span(v) or {}
    item = {
        **request.model_dump(),
        **identity,
        "label_id": uuid4().hex,
        "reviewer": username,
        "reviewed_at": now().isoformat(),
        "project": v.get("project", "default"),
        "tool_name": span.get("gen_ai.tool.name", v.get("tool_name")),
        "flag_types": [f["type"] for f in v["flags"]],
    }
    try:
        await labels.insert_one({"_id": f"{username}:{request.verdict_id}", **item})
    except DuplicateKeyError:
        raise HTTPException(409, "Already reviewed.")
    return item


@router.get("/review")
async def get_review_feed(
    flag_type: str | None = None,
    agent_id: str | None = None,
    limit: int = Query(50, ge=1, le=100),
    project: str | None = None,
    state: Literal["pending", "reviewed"] = "pending",
    user: dict = Depends(get_current_user),
):
    username = user["username"]
    query = reviewable(username, project)
    ids = await labels.distinct("verdict_id", {"username": username})
    query["verdict_id"] = {"$in" if state == "reviewed" else "$nin": ids}
    if flag_type:
        query["flags.type"] = flag_type
    if agent_id:
        query["agent_id"] = agent_id
    items = await mongo_client.verdicts.find(query, {"_id": 0}).sort("evaluated_at", -1).to_list(length=limit)
    span_ids = [v["span_id"] for v in items if v.get("span_id")]
    spans = {}
    if span_ids:
        async for span in mongo_client.traces.find(
            _with_project_filter({"username": username, "span_id": {"$in": span_ids}}, project)
        ):
            spans[(span.get("project", "default"), span["trace_id"], span["span_id"])] = span
    saved = {}
    if state == "reviewed":
        async for item in labels.find(
            {"username": username, "verdict_id": {"$in": [v["verdict_id"] for v in items]}}, {"_id": 0}
        ).sort("reviewed_at", 1):
            saved[item["verdict_id"]] = item
    for v in items:
        v["human_label"] = saved.get(v["verdict_id"])
        span = spans.get((v.get("project", "default"), v["trace_id"], v.get("span_id")))
        if span:
            v["span_context"] = {
                "agent_id": span.get("agent_id"),
                "tool_name": span.get("gen_ai.tool.name", span.get("tool_name")),
                "arguments": span.get("gen_ai.tool.call.arguments", span.get("tool_arguments", {})),
                "result": span.get("gen_ai.tool.call.result", span.get("tool_result")),
            }
    return {"count": len(items), "items": items}


@router.get("/verdict/{verdict_id}")
async def get_verdict_context(verdict_id: str, user: dict = Depends(get_current_user)):
    try:
        return await feedback_loop.get_verdict_context(verdict_id, username=user["username"])
    except ValueError:
        raise HTTPException(404, "Verdict not found")


@router.get("/metrics", response_model=AgreementMetricsResponse)
async def get_agreement_metrics(project: str | None = None, user: dict = Depends(get_current_user)):
    username = user["username"]
    saved = {}
    async for label in labels.find(
        {"username": username},
        {
            "verdict_id": 1,
            "reviewer_verdict": 1,
        },
    ).sort("reviewed_at", 1):
        saved[label["verdict_id"]] = label
    if not saved:
        return {"total": 0}
    query = {**reviewable(username, project), "verdict_id": {"$in": list(saved)}}
    verdicts = {
        v["verdict_id"]: v
        async for v in mongo_client.verdicts.find(query, {"verdict_id": 1, "prompt_version": 1})
    }
    return feedback_loop.calculate_agreement_metrics([saved[k] for k in verdicts], verdicts)
