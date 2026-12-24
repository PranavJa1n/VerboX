from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from backend.auth.deps import get_current_user
from backend.mongo_util.mongo_client import mongo_client, normalize_project_name


router = APIRouter()


def _with_project_filter(query: dict, project: Optional[str]) -> dict:
    if not project or project.strip().lower() in ("", "all"):
        return query
    norm = normalize_project_name(project)
    if norm == "default":
        return {"$and": [query, {"$or": [{"project": "default"}, {"project": {"$exists": False}}]}]}
    return {**query, "project": norm}


def span_key(doc):
    return (doc.get("project", "default"), doc.get("trace_id"), doc.get("span_id"))


def _instant(value):
    """Return an unambiguous timestamp, including milliseconds, for a recorded event."""
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value)
        except ValueError:
            return None
    if not isinstance(value, datetime):
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat(timespec="milliseconds")


@router.get("/stats")
async def get_stats(project: Optional[str] = None, user: dict = Depends(get_current_user)):
    username = user["username"]
    query = _with_project_filter({"username": username}, project)
    reviews = set(await mongo_client.db.human_labels.distinct("verdict_id", {"username": username}))
    blocks = saved = total_flags = pending = 0
    async for v in mongo_client.verdicts.find(
        query,
        {
            "verdict_id": 1,
            "verdict_type": 1,
            "flags.type": 1,
            "decision": 1,
        },
    ):
        if v.get("verdict_type") == "guardrail":
            blocks += v.get("decision") == "blocked"
            saved += v.get("decision") == "cached"
        elif v.get("verdict_type") in ("step", "contradiction") and v.get("flags"):
            total_flags += len(v["flags"])
            pending += v.get("verdict_id") not in reviews
    return {"blocks": blocks, "saved": saved, "flags": total_flags, "review": pending, "pending": pending}


@router.get("/verdicts")
async def get_verdicts(
    limit: int = Query(50, ge=1, le=100),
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

        if severity_min > 0:
            query["flags.severity"] = {"$gte": severity_min}
        verdicts = await mongo_client.verdicts.find(query).sort("evaluated_at", -1).to_list(length=limit)

        span_ids = [v["span_id"] for v in verdicts if v.get("span_id")]
        span_map = {}
        if span_ids:
            spans = await mongo_client.traces.find(
                {"username": username, "span_id": {"$in": span_ids}}
            ).to_list(length=None)
            span_map = {span_key(s): s for s in spans}

        rows = []
        for v in verdicts:
            v_type = v.get("verdict_type", "step")
            flags = v.get("flags", [])
            evaluated_at = v.get("evaluated_at")
            identity = {
                "project": v.get("project", "default"),
                "spanId": v.get("span_id"),
                "evaluatedAt": _instant(evaluated_at),
            }
            time_str = (
                evaluated_at.strftime("%H:%M:%S UTC")
                if hasattr(evaluated_at, "strftime")
                else str(evaluated_at)[:19] + " UTC"
            )

            if v_type == "guardrail":
                severity = 1.0 if v.get("decision") == "blocked" else 0.0
                if severity < severity_min:
                    continue
                rows.append(
                    {
                        **identity,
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
                    }
                )
            else:
                span = span_map.get(span_key(v), {})
                if flags:
                    top_flag = max(flags, key=lambda f: f.get("severity", 0))
                    severity = top_flag.get("severity", 0.0)
                    rule = top_flag.get("type", "unknown")
                    decision = "flagged"
                    reason = top_flag.get("reason", "")
                else:
                    severity = 0.0
                    rule = "clean"
                    decision = "clean"
                    reason = "No policy or behavioral issues detected by LLM Judge."

                if severity < severity_min:
                    continue

                rows.append(
                    {
                        **identity,
                        "id": v.get("verdict_id"),
                        "time": time_str,
                        "trace": v.get("trace_id", ""),
                        "agent": span.get("agent_id", v.get("agent_id", "unknown")),
                        "tool": span.get(
                            "gen_ai.tool.name", span.get("tool_name", v.get("tool_name", "unknown"))
                        ),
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
                    }
                )

            if len(rows) >= limit:
                break

        return {"count": len(rows), "items": rows}
    except Exception:
        raise HTTPException(status_code=500, detail="Unable to load dashboard data.")


@router.get("/trust-scores")
async def get_trust_scores(
    project: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    try:
        username = user["username"]
        step_verdicts = await mongo_client.verdicts.find(
            _with_project_filter({"username": username, "verdict_type": "step"}, project),
            {"project": 1, "trace_id": 1, "agent_id": 1, "span_id": 1, "flags.type": 1},
        ).to_list(length=None)

        span_ids = [v["span_id"] for v in step_verdicts if not v.get("agent_id") and v.get("span_id")]
        spans = (
            await mongo_client.traces.find(
                _with_project_filter({"username": username, "span_id": {"$in": span_ids}}, project),
                {"project": 1, "trace_id": 1, "agent_id": 1, "span_id": 1},
            ).to_list(length=None)
            if span_ids
            else []
        )
        span_map = {span_key(s): s for s in spans}

        agent_stats: dict = {}
        for v in step_verdicts:
            span = span_map.get(span_key(v), {})
            agent_id = v.get("agent_id") or span.get("agent_id", "unknown")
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
            rows.append(
                {
                    "agent": agent_id,
                    "clean": counts["clean"],
                    "flagged": counts["flagged"],
                    "trust": str(trust),
                }
            )

        rows.sort(key=lambda r: float(r["trust"]))
        return {"items": rows}
    except Exception:
        raise HTTPException(status_code=500, detail="Unable to load dashboard data.")


@router.get("/contradictions")
async def get_contradictions(
    limit: int = Query(50, ge=1, le=100),
    project: Optional[str] = Query(default=None),
    user: dict = Depends(get_current_user),
):
    try:
        username = user["username"]
        verdicts = (
            await mongo_client.verdicts.find(
                _with_project_filter({"username": username, "verdict_type": "contradiction"}, project)
            )
            .sort("evaluated_at", -1)
            .limit(limit)
            .to_list(length=limit)
        )

        trace_ids = list({v.get("trace_id") for v in verdicts if v.get("trace_id")})
        claims_by_trace: dict = {}
        if trace_ids:
            spans = (
                await mongo_client.traces.find({"username": username, "trace_id": {"$in": trace_ids}})
                .sort("start_time", 1)
                .to_list(length=None)
            )
            for s in spans:
                tid = s.get("trace_id")
                if not tid:
                    continue
                claims_by_trace.setdefault((s.get("project", "default"), tid), []).append(
                    {
                        "agent_id": s.get("agent_id", "unknown"),
                        "tool_name": s.get("gen_ai.tool.name", s.get("tool_name", "unknown")),
                        "reasoning_snippet": s.get("reasoning_snippet"),
                        "result": s.get("gen_ai.tool.call.result", s.get("tool_result")),
                    }
                )

        items = []
        for v in verdicts:
            evaluated_at = v.get("evaluated_at")
            evaluated_str = (
                evaluated_at.isoformat() if hasattr(evaluated_at, "isoformat") else str(evaluated_at or "")
            )
            tid = v.get("trace_id", "")
            for idx, flag in enumerate(v.get("flags", [])):
                items.append(
                    {
                        "id": f"{v.get('verdict_id', '')}_{idx}" if idx > 0 else v.get("verdict_id", ""),
                        "verdictId": v.get("verdict_id", ""),
                        "project": v.get("project", "default"),
                        "traceId": tid,
                        "text": flag.get("reason", ""),
                        "statements": flag.get("statements", []),
                        "sim": str(round(flag.get("severity", 0.0), 2)),
                        "severity": flag.get("severity", 0.0),
                        "judgeModel": v.get("judge_model", "gpt-4o"),
                        "evaluatedAt": evaluated_str,
                        "claims": claims_by_trace.get((v.get("project", "default"), tid), []),
                    }
                )

        return {"count": len(items), "items": items}
    except Exception:
        raise HTTPException(status_code=500, detail="Unable to load dashboard data.")


@router.get("/topology")
async def get_topology(
    trace_id: Optional[str] = Query(default=None, max_length=160),
    project: Optional[str] = Query(default=None),
    trace_project: Optional[str] = Query(default=None, max_length=60),
    user: dict = Depends(get_current_user),
):
    username = user["username"]
    scope = _with_project_filter({"username": username}, project)
    # The picker needs only the most recent call per run. Never load payloads for
    # every candidate trace. OTel names are literal dotted MongoDB field names.
    cursor = await mongo_client.traces.aggregate(
        [
            {"$match": scope},
            {"$sort": {"start_time": -1, "_id": -1}},
            {"$limit": 200},
            {
                "$project": {
                    "project": 1,
                    "trace_id": 1,
                    "start_time": 1,
                    "agent_id": 1,
                    "tool": {"$ifNull": [{"$getField": "gen_ai.tool.name"}, "$tool_name"]},
                }
            },
        ]
    )
    recent = []
    seen = set()
    async for span in cursor:
        name, tid = span.get("project", "default"), span.get("trace_id")
        if not tid or (name, tid) in seen:
            continue
        seen.add((name, tid))
        recent.append(
            {
                "project": name,
                "trace_id": tid,
                "last_start": _instant(span.get("start_time")),
                "tool": span.get("tool") or "unknown",
                "agent": span.get("agent_id") or "unknown",
            }
        )
        if len(recent) == 20:
            break

    tid = trace_id or (recent[0]["trace_id"] if recent else None)
    active_project = project if project and project != "all" else trace_project
    if tid and not active_project:
        active_project = next((row["project"] for row in recent if row["trace_id"] == tid), None)
        if not active_project:
            latest = await mongo_client.traces.find_one(
                {"username": username, "trace_id": tid}, {"project": 1}, sort=[("start_time", -1)]
            )
            if latest:
                active_project = latest.get("project", "default")

    # Scope the selected run independently of the recent list so a linked audit
    # can open an older trace. A miss must never silently display a different run.
    spans = []
    if tid and active_project and active_project != "all":
        active_project = normalize_project_name(active_project)
        spans = (
            await mongo_client.traces.find(
                _with_project_filter({"username": username, "trace_id": tid}, active_project)
            )
            .sort([("start_time", 1), ("_id", 1)])
            .to_list(length=201)
        )

    truncated = len(spans) > 200
    spans = spans[:200]
    agents = {s["span_id"]: s.get("agent_id", "unknown") for s in spans if s.get("span_id")}
    audits = {}
    if agents:
        query = _with_project_filter(
            {
                "username": username,
                "trace_id": tid,
                "span_id": {"$in": list(agents)},
                "verdict_type": "step",
            },
            active_project,
        )
        async for audit in mongo_client.verdicts.find(
            query, {"span_id": 1, "verdict_id": 1, "flags": 1}
        ).sort("evaluated_at", -1):
            audits.setdefault(audit["span_id"], audit)

    nodes: dict = {}
    edges = []
    steps = []
    for span in spans:
        agent = span.get("agent_id", "unknown")
        tool = span.get("gen_ai.tool.name", span.get("tool_name", "unknown"))
        sid = span.get("span_id", "")
        parent = span.get("parent_span_id")
        audit = audits.get(sid)
        flags = audit.get("flags", []) if audit else []
        node = nodes.setdefault(agent, {"agent": agent, "calls": 0, "flagged": 0, "tools": []})
        node["calls"] += 1
        node["flagged"] += int(bool(flags))
        if tool not in node["tools"]:
            node["tools"].append(tool)
        # Adjacent timestamps do not establish a causal relationship.
        if parent in agents and agents[parent] != agent:
            edges.append({"from": agents[parent], "to": agent, "tool": tool})
        start = _instant(span.get("start_time"))
        steps.append(
            {
                "span_id": sid,
                "parent_span_id": parent,
                "agent": agent,
                "tool": tool,
                "arguments": span.get("gen_ai.tool.call.arguments", span.get("tool_arguments", {})),
                "result": span.get("gen_ai.tool.call.result", span.get("tool_result")),
                "reasoning_snippet": span.get("reasoning_snippet"),
                "flagged": bool(flags),
                "flags": flags,
                "verdict_id": audit.get("verdict_id") if audit else None,
                "audit": "flagged" if flags else "clean" if audit else "unassessed",
                "time": start[11:19] + " UTC" if start else "",
                "start_time": start,
                "end_time": _instant(span.get("end_time")),
            }
        )
    return {
        "traces": list(dict.fromkeys(row["trace_id"] for row in recent)),
        "recent": recent,
        "truncated": truncated,
        "active_trace_id": tid if spans else None,
        "active_project": active_project if spans else None,
        "nodes": list(nodes.values()),
        "edges": edges,
        "steps": steps,
    }
