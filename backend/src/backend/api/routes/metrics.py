from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from backend.auth.deps import get_current_user
from backend.mongo_util.mongo_client import mongo_client, normalize_project_name
from backend.dedup.redis_client import RedisClient

router = APIRouter()
redis = RedisClient()


def _with_project_filter(query: dict, project: Optional[str]) -> dict:
    if not project or project.strip().lower() in ("", "all"):
        return query
    norm = normalize_project_name(project)
    if norm == "default":
        return {"$and": [query, {"$or": [{"project": "default"}, {"project": {"$exists": False}}]}]}
    return {**query, "project": norm}

FLAG_TO_DECISION = {
    "policy_violation": "blocked",
    "risky": "blocked",
    "redundant": "cached",
    "inconsistent": "halted",
    "multi_agent_contradiction": "halted",
}


@router.get("/stats")
async def get_stats(
    project: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    try:
        username = user["username"]
        all_verdicts = await mongo_client.verdicts.find(
            _with_project_filter({"username": username}, project)
        ).to_list(length=None)

        blocks = sum(1 for v in all_verdicts if v.get("flags"))
        total_flags = sum(len(v.get("flags", [])) for v in all_verdicts)

        verdict_ids = {v.get("verdict_id") for v in all_verdicts if v.get("verdict_id")}
        labeled_ids = set()
        async for label in mongo_client.db["human_labels"].find({"username": username}, {"verdict_id": 1}):
            if label["verdict_id"] in verdict_ids:
                labeled_ids.add(label["verdict_id"])

        review = sum(
            1 for v in all_verdicts
            if v.get("verdict_type", "step") != "guardrail"
            and v.get("flags")
            and v.get("verdict_id") not in labeled_ids
        )

        saved = redis.get_duplicate_counter(username=username, project=project)

        return {
            "blocks": blocks,
            "saved": saved,
            "flags": total_flags,
            "review": review,
            "pending": review,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/verdicts")
async def get_verdicts(
    limit: int = 50,
    severity_min: float = 0.0,
    flag_type: Optional[str] = None,
    project: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    try:
        username = user["username"]
        query: dict = {
            "username": username,
            "verdict_type": {"$in": ["step", "guardrail"]},
        }
        if flag_type:
            query["flags.type"] = flag_type
        query = _with_project_filter(query, project)

        verdicts = await mongo_client.verdicts.find(query).sort("evaluated_at", -1).to_list(length=None)

        span_ids = [v["span_id"] for v in verdicts if v.get("span_id")]
        span_map = {}
        if span_ids:
            spans = await mongo_client.traces.find(
                {"username": username, "span_id": {"$in": span_ids}}
            ).to_list(length=None)
            span_map = {s["span_id"]: s for s in spans}

        rows = []
        for v in verdicts:
            v_type = v.get("verdict_type", "step")
            flags = v.get("flags", [])
            evaluated_at = v.get("evaluated_at")
            time_str = (
                evaluated_at.strftime("%H:%M:%S UTC")
                if hasattr(evaluated_at, "strftime")
                else str(evaluated_at)[:19] + " UTC"
            )

            if v_type == "guardrail":
                severity = 1.0 if v.get("decision") == "blocked" else 0.0
                if severity < severity_min:
                    continue
                rows.append({
                    "id": v.get("verdict_id"),
                    "time": time_str,
                    "trace": v.get("trace_id", ""),
                    "agent": v.get("agent_id", "unknown"),
                    "tool": v.get("tool_name", "unknown"),
                    "rule": v.get("rule", "guardrail"),
                    "decision": v.get("decision", "blocked"),
                    "severity": severity,
                    "reason": v.get("reason", ""),
                    "arguments": v.get("arguments", {}),
                    "result": v.get("result"),
                    "flags": flags,
                    "judgeModel": v.get("judge_model", "tier1"),
                    "promptVersion": v.get("prompt_version", "v1"),
                    "verdictType": v_type,
                })
            else:
                span = span_map.get(v.get("span_id"), {})
                if flags:
                    top_flag = max(flags, key=lambda f: f.get("severity", 0))
                    severity = top_flag.get("severity", 0.0)
                    rule = top_flag.get("type", "unknown")
                    decision = FLAG_TO_DECISION.get(rule, "blocked")
                    reason = top_flag.get("reason", "")
                else:
                    severity = 0.0
                    rule = "clean"
                    decision = "allowed"
                    reason = "No policy or behavioral issues detected by LLM Judge."

                if severity < severity_min:
                    continue

                rows.append({
                    "id": v.get("verdict_id"),
                    "time": time_str,
                    "trace": v.get("trace_id", ""),
                    "agent": span.get("agent_id", "unknown"),
                    "tool": span.get("gen_ai.tool.name", span.get("tool_name", "unknown")),
                    "rule": rule,
                    "decision": decision,
                    "severity": severity,
                    "reason": reason,
                    "arguments": span.get("gen_ai.tool.call.arguments", span.get("tool_arguments", {})),
                    "result": span.get("gen_ai.tool.call.result", span.get("tool_result")),
                    "reasoningSnippet": span.get("reasoning_snippet"),
                    "flags": flags,
                    "judgeModel": v.get("judge_model", "gpt-4o"),
                    "promptVersion": v.get("prompt_version", "v1"),
                    "verdictType": v_type,
                })

            if len(rows) >= limit:
                break

        return {"count": len(rows), "items": rows}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/trust-scores")
async def get_trust_scores(
    project: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    try:
        username = user["username"]
        step_verdicts = await mongo_client.verdicts.find(
            _with_project_filter({"username": username, "verdict_type": "step"}, project)
        ).to_list(length=None)

        span_ids = [v["span_id"] for v in step_verdicts if v.get("span_id")]
        spans = await mongo_client.traces.find(
            {"username": username, "span_id": {"$in": span_ids}}
        ).to_list(length=None)
        span_map = {s["span_id"]: s for s in spans}

        agent_stats: dict = {}
        for v in step_verdicts:
            span = span_map.get(v.get("span_id"), {})
            agent_id = span.get("agent_id", "unknown")
            is_flagged = bool(v.get("flags"))

            if agent_id not in agent_stats:
                agent_stats[agent_id] = {"clean": 0, "flagged": 0}

            if is_flagged:
                agent_stats[agent_id]["flagged"] += 1
            else:
                agent_stats[agent_id]["clean"] += 1

        rows = []
        for agent_id, counts in agent_stats.items():
            total = counts["clean"] + counts["flagged"]
            trust = round(counts["clean"] / total, 2) if total > 0 else 1.0
            rows.append({
                "agent": agent_id,
                "clean": counts["clean"],
                "flagged": counts["flagged"],
                "trust": str(trust),
            })

        rows.sort(key=lambda r: float(r["trust"]))
        return {"items": rows}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/contradictions")
async def get_contradictions(
    limit: int = 50,
    project: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    try:
        username = user["username"]
        verdicts = await mongo_client.verdicts.find(
            _with_project_filter({"username": username, "verdict_type": "contradiction"}, project)
        ).sort("evaluated_at", -1).limit(limit).to_list(length=limit)

        trace_ids = list({v.get("trace_id") for v in verdicts if v.get("trace_id")})
        claims_by_trace: dict = {}
        if trace_ids:
            spans = await mongo_client.traces.find(
                {"username": username, "trace_id": {"$in": trace_ids}}
            ).sort("start_time", 1).to_list(length=None)
            for s in spans:
                tid = s.get("trace_id")
                if not tid:
                    continue
                claims_by_trace.setdefault(tid, []).append({
                    "agent_id": s.get("agent_id", "unknown"),
                    "tool_name": s.get("gen_ai.tool.name", s.get("tool_name", "unknown")),
                    "reasoning_snippet": s.get("reasoning_snippet"),
                    "result": s.get("gen_ai.tool.call.result", s.get("tool_result")),
                })

        items = []
        for v in verdicts:
            evaluated_at = v.get("evaluated_at")
            evaluated_str = (
                evaluated_at.isoformat()
                if hasattr(evaluated_at, "isoformat")
                else str(evaluated_at or "")
            )
            tid = v.get("trace_id", "")
            for idx, flag in enumerate(v.get("flags", [])):
                items.append({
                    "id": f"{v.get('verdict_id', '')}_{idx}" if idx > 0 else v.get("verdict_id", ""),
                    "verdictId": v.get("verdict_id", ""),
                    "traceId": tid,
                    "text": flag.get("reason", ""),
                    "sim": str(round(flag.get("severity", 0.0), 2)),
                    "severity": flag.get("severity", 0.0),
                    "judgeModel": v.get("judge_model", "gpt-4o"),
                    "evaluatedAt": evaluated_str,
                    "claims": claims_by_trace.get(tid, []),
                })

        return {"count": len(items), "items": items}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/topology")
async def get_topology(
    trace_id: Optional[str] = None,
    project: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    try:
        username = user["username"]
        recent_spans = await mongo_client.traces.find(
            _with_project_filter({"username": username}, project),
            {"trace_id": 1, "start_time": 1},
        ).sort("start_time", -1).limit(200).to_list(length=200)

        seen = set()
        traces: list[str] = []
        for s in recent_spans:
            tid = s.get("trace_id")
            if tid and tid not in seen:
                seen.add(tid)
                traces.append(tid)
            if len(traces) >= 20:
                break

        active_trace_id = trace_id if trace_id in seen else (traces[0] if traces else None)
        if not active_trace_id:
            return {"traces": [], "active_trace_id": None, "nodes": [], "edges": [], "steps": []}

        spans = await mongo_client.traces.find(
            {"username": username, "trace_id": active_trace_id}
        ).sort("start_time", 1).to_list(length=None)

        span_ids = [s.get("span_id") for s in spans if s.get("span_id")]
        flagged_spans = set()
        if span_ids:
            verdicts = await mongo_client.verdicts.find(
                {"username": username, "span_id": {"$in": span_ids}, "flags": {"$ne": []}}
            ).to_list(length=None)
            flagged_spans = {v["span_id"] for v in verdicts if v.get("span_id")}

        nodes_map: dict = {}
        edges: list[dict] = []
        steps: list[dict] = []
        prev_agent: Optional[str] = None

        for s in spans:
            agent = s.get("agent_id", "unknown")
            tool = s.get("gen_ai.tool.name", s.get("tool_name", "unknown"))
            sid = s.get("span_id", "")
            is_flagged = sid in flagged_spans

            if agent not in nodes_map:
                nodes_map[agent] = {"agent": agent, "calls": 0, "flagged": 0, "tools": []}
            nodes_map[agent]["calls"] += 1
            if is_flagged:
                nodes_map[agent]["flagged"] += 1
            if tool not in nodes_map[agent]["tools"]:
                nodes_map[agent]["tools"].append(tool)

            if prev_agent and prev_agent != agent:
                edges.append({"from": prev_agent, "to": agent, "tool": tool})
            prev_agent = agent

            start_t = s.get("start_time")
            steps.append({
                "span_id": sid,
                "agent": agent,
                "tool": tool,
                "arguments": s.get("gen_ai.tool.call.arguments", s.get("tool_arguments", {})),
                "result": s.get("gen_ai.tool.call.result", s.get("tool_result")),
                "reasoning_snippet": s.get("reasoning_snippet"),
                "flagged": is_flagged,
                "time": start_t.strftime("%H:%M:%S UTC") if hasattr(start_t, "strftime") else str(start_t or "")[:19],
            })

        return {
            "traces": traces,
            "active_trace_id": active_trace_id,
            "nodes": list(nodes_map.values()),
            "edges": edges,
            "steps": steps,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
