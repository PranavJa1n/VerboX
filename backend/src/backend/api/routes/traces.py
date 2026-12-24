import asyncio
import hashlib
import json
import logging
import os
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from pymongo.errors import DuplicateKeyError

from backend.auth.deps import get_user_by_api_key
from backend.billing import now, reserve, settle
from backend.contradiction_detection.engine import AgnosticContradictionEngine
from backend.dedup.cache import Cache
from backend.judge.judge import evaluate
from backend.mongo_util.mongo_client import mongo_client, normalize_project_name
from backend.schemas.evaluate import EvaluationRequest
from backend.schemas.trace import TraceSpan, TraceIngestionResponse

log = logging.getLogger(__name__)
dedup_cache = Cache()
router = APIRouter()
contradiction_engine = AgnosticContradictionEngine()


def key(*parts):
    return hashlib.sha256(json.dumps(parts).encode()).hexdigest()


async def audit_span(span, username, project, ticket):
    try:
        reviews = (
            await mongo_client.db.human_labels.find(
                {
                    "username": username,
                    "project": project,
                    "tool_name": span.tool_name,
                    "reviewer_verdict": {"$in": ["disagree", "partially_correct"]},
                },
                {"_id": 0, "correction_note": 1, "reviewer_verdict": 1, "flag_types": 1},
            )
            .sort("reviewed_at", -1)
            .to_list(length=3)
        )
        step = {
            "trace_id": span.trace_id,
            "span_id": span.span_id,
            "tool_name": span.tool_name,
            "arguments": span.tool_arguments,
            "result": span.tool_result,
            "reviews": reviews,
        }
        verdict = await asyncio.to_thread(evaluate, step)
        await mongo_client.save_verdict(
            {
                **verdict.model_dump(),
                "username": username,
                "project": project,
                "agent_id": span.agent_id,
                "tool_name": span.tool_name,
                "ticket": ticket,
            }
        )
    except Exception:
        log.error("Audit failed for reservation %s", ticket)
        await settle(username, ticket, refund=True)
        return
    await settle(username, ticket)


@router.post("/", response_model=TraceIngestionResponse, status_code=202)
async def ingest_trace(
    span: TraceSpan, background_tasks: BackgroundTasks, username: str = Depends(get_user_by_api_key)
):
    project = normalize_project_name(span.project)
    doc_id = key(username, project, span.trace_id, span.span_id)
    if await mongo_client.traces.find_one({"_id": doc_id}, {"_id": 1}):
        return TraceIngestionResponse(status="duplicate", span_id=span.span_id, message="Already received.")
    ticket = await reserve(username, 1, "audit", span.span_id)
    try:
        await mongo_client.ensure_project(username, project, tool_request=True)
        await mongo_client.save_span(
            {
                **span.model_dump(by_alias=True),
                "_id": doc_id,
                "username": username,
                "project": project,
                "ticket": ticket,
            }
        )
    except DuplicateKeyError:
        await settle(username, ticket, refund=True)
        return TraceIngestionResponse(status="duplicate", span_id=span.span_id, message="Already received.")
    except Exception:
        await settle(username, ticket, refund=True)
        raise
    if span.cacheable and span.tool_result is not None:
        req = EvaluationRequest(
            agent_id=span.agent_id, tool_name=span.tool_name, arguments=span.tool_arguments, project=project
        )
        try:
            await asyncio.to_thread(dedup_cache.save_result, req, span.tool_result, username, project)
        except Exception:
            log.warning("Cache write failed")
    background_tasks.add_task(audit_span, span, username, project, ticket)
    return TraceIngestionResponse(span_id=span.span_id)


async def compare_pairs(pairs, trace_id, username, project, ticket, batch_id):
    try:
        conflicts = await asyncio.to_thread(contradiction_engine.check_pairs, pairs)
        if conflicts:
            await mongo_client.save_verdict(
                {
                    "verdict_id": uuid4().hex,
                    "verdict_type": "contradiction",
                    "trace_id": trace_id,
                    "username": username,
                    "project": project,
                    "ticket": ticket,
                    "flags": [
                        {
                            "type": "multi_agent_contradiction",
                            "severity": c["severity"],
                            "reason": c["reasoning"],
                            "statements": [c["statement_a"], c["statement_b"]],
                        }
                        for c in conflicts
                    ],
                    "judge_model": os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o"),
                    "prompt_version": "conflicts-v1",
                    "evaluated_at": now(),
                }
            )
        await mongo_client.db.batches.update_one({"_id": batch_id}, {"$set": {"completed": True}})
    except Exception:
        log.error("Comparison failed for reservation %s", ticket)
        await settle(username, ticket, refund=True)
        await mongo_client.db.batches.delete_one({"_id": batch_id})
        return
    await settle(username, ticket)


@router.post("/{trace_id}/complete", status_code=202)
async def complete_trace(
    trace_id: str,
    background_tasks: BackgroundTasks,
    project: str = Query("default", max_length=60),
    username: str = Depends(get_user_by_api_key),
):
    name = normalize_project_name(project)
    spans = await mongo_client.get_spans_by_trace(trace_id, username, name)
    if not spans:
        raise HTTPException(404, "Trace not found")
    batch_id = key(username, name, trace_id, sorted(s["span_id"] for s in spans))
    if await mongo_client.db.batches.find_one({"_id": batch_id}):
        return {"status": "duplicate", "credits": 0}
    claims = [
        str(value)[:2000]
        for s in spans
        for value in (s.get("reasoning_snippet"), s.get("gen_ai.tool.call.result"))
        if value
    ]
    candidates = await asyncio.to_thread(contradiction_engine.candidates, claims[:16])
    pairs = candidates[:8]
    if not pairs:
        return {"status": "no_matches", "credits": 0, "limited": len(claims) > 16}
    ticket = await reserve(username, len(pairs), "comparison", trace_id)
    try:
        await mongo_client.db.batches.insert_one({"_id": batch_id, "ticket": ticket})
    except DuplicateKeyError:
        await settle(username, ticket, refund=True)
        return {"status": "duplicate", "credits": 0}
    except Exception:
        await settle(username, ticket, refund=True)
        raise
    background_tasks.add_task(compare_pairs, pairs, trace_id, username, name, ticket, batch_id)
    return {"status": "accepted", "credits": len(pairs), "limited": len(claims) > 16 or len(candidates) > 8}
