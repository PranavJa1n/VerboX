from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Optional, Dict, Any
from backend.auth.deps import get_current_user
from backend.schemas.feedback import SubmitLabelRequest, SubmitLabelResponse, AgreementMetricsResponse
from backend.mongo_util.mongo_client import mongo_client
from backend.utility.human_feedback import HumanFeedbackLoop

router = APIRouter()

feedback_loop = HumanFeedbackLoop(mongo_client=mongo_client)


@router.post("/label", response_model=SubmitLabelResponse)
async def submit_label(request: SubmitLabelRequest, user: dict = Depends(get_current_user)):
    """
    A human reviewer records agree/disagree/partially_correct on a
    specific verdict, with an optional correction note.
    """
    try:
        label = await feedback_loop.submit_label(
            verdict_id=request.verdict_id,
            reviewer=request.reviewer or user["username"],
            reviewer_verdict=request.reviewer_verdict,
            correction_note=request.correction_note or "",
            username=user["username"],
        )
        return SubmitLabelResponse(**label.to_dict())
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to submit label: {str(e)}")


@router.get("/review")
async def get_review_feed(
    flag_type: Optional[str] = Query(default=None),
    agent_id: Optional[str] = Query(default=None),
    limit: int = Query(default=100, le=500),
    project: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    """
    Returns verdicts for a human reviewer to browse, optionally filtered
    by flag type. No prioritization/sampling -- full feed, reviewer picks.
    """
    try:
        items = await feedback_loop.get_review_feed(
            flag_type=flag_type,
            agent_id=agent_id,
            limit=limit,
            username=user["username"],
            project=project,
        )
        verdict_ids = [v["verdict_id"] for v in items if v.get("verdict_id")]
        if verdict_ids:
            cursor = mongo_client.db["human_labels"].find(
                {"username": user["username"], "verdict_id": {"$in": verdict_ids}}
            )
            labels = await cursor.to_list(length=None)
            label_map = {}
            for lbl in labels:
                lbl.pop("_id", None)
                label_map[lbl["verdict_id"]] = lbl
            for v in items:
                vid = v.get("verdict_id")
                if vid in label_map:
                    v["human_label"] = label_map[vid]

        span_ids = [v["span_id"] for v in items if v.get("span_id")]
        if span_ids:
            spans = await mongo_client.traces.find(
                {"username": user["username"], "span_id": {"$in": span_ids}}
            ).to_list(length=None)
            span_map = {s["span_id"]: s for s in spans}
            for v in items:
                s = span_map.get(v.get("span_id"))
                if s:
                    v["span_context"] = {
                        "agent_id": s.get("agent_id", "unknown"),
                        "tool_name": s.get("gen_ai.tool.name", s.get("tool_name", "unknown")),
                        "arguments": s.get("gen_ai.tool.call.arguments", s.get("tool_arguments", {})),
                        "result": s.get("gen_ai.tool.call.result", s.get("tool_result")),
                    }
        return {"count": len(items), "items": items}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch review feed: {str(e)}")


@router.get("/verdict/{verdict_id}")
async def get_verdict_context(verdict_id: str, user: dict = Depends(get_current_user)):
    """
    Full context for one verdict: the verdict itself, the span it judged,
    other steps in the same trace, and any existing human labels on it.
    """
    try:
        return await feedback_loop.get_verdict_context(verdict_id, username=user["username"])
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch verdict context: {str(e)}")


@router.get("/metrics", response_model=AgreementMetricsResponse)
async def get_agreement_metrics(
    project: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    """
    Judge-vs-human agreement rate, broken down by prompt_version -- the
    trend line showing whether the judge is improving over iterations.
    """
    try:
        username = user["username"]
        labels = await feedback_loop.get_all_labels(username=username)

        verdict_ids = list({l["verdict_id"] for l in labels})
        verdicts_map: Dict[str, Any] = {}
        if verdict_ids:
            v_query: Dict[str, Any] = {"username": username, "verdict_id": {"$in": verdict_ids}}
            if project and project.strip().lower() not in ("", "all"):
                norm = project.strip().lower()
                if norm == "default":
                    v_query = {"$and": [v_query, {"$or": [{"project": "default"}, {"project": {"$exists": False}}]}]}
                else:
                    v_query["project"] = norm
            cursor = mongo_client.verdicts.find(v_query)
            docs = await cursor.to_list(length=None)
            verdicts_map = {d["verdict_id"]: d for d in docs}
            if project and project.strip().lower() not in ("", "all"):
                labels = [l for l in labels if l["verdict_id"] in verdicts_map]

        metrics = feedback_loop.calculate_agreement_metrics(labels, verdicts_map)
        return AgreementMetricsResponse(**metrics)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to compute metrics: {str(e)}")