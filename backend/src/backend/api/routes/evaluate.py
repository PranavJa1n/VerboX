from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, HTTPException, Depends
from backend.api.routes.approvals import review_call
from backend.schemas.evaluate import EvaluationRequest, EvaluationResponse
from backend.dedup.cache import Cache, MISS
from backend.policy.evaluator import evaluate
from backend.policy.schema import PolicyRule
from backend.auth.deps import get_user_by_api_key
from backend.mongo_util.mongo_client import mongo_client

router = APIRouter()

dedup_cache = Cache()


async def _log_guardrail_event(
    username: str,
    project: str,
    request: EvaluationRequest,
    decision: str,
    rule: str,
    reason: str,
    result: dict | None = None,
    flags: list[dict] | None = None,
):
    try:
        doc = {
            "verdict_id": f"gd_{uuid.uuid4().hex}",
            "verdict_type": "guardrail",
            "trace_id": "tier1-guard" if decision == "blocked" else "tier1-cache",
            "span_id": None,
            "username": username,
            "project": project,
            "agent_id": request.agent_id,
            "tool_name": request.tool_name,
            "arguments": request.arguments,
            "result": result,
            "decision": decision,
            "rule": rule,
            "reason": reason,
            "flags": flags or [],
            "judge_model": "tier1-yaml" if decision == "blocked" else "tier1-redis",
            "prompt_version": "v1",
            "evaluated_at": datetime.now(timezone.utc),
        }
        await mongo_client.save_verdict(doc)
    except Exception:
        print("Warning: failed to log guardrail event")


@router.post("/", response_model=EvaluationResponse)
async def evaluate_tool_call(
    request: EvaluationRequest,
    username: str = Depends(get_user_by_api_key),
):
    """
    Tier 1 Gatekeeper: Evaluates per-project deterministic policies and intercepts duplicate calls.
    """
    try:
        project = await mongo_client.ensure_project(username, request.project, tool_request=True)

        raw_rules = await mongo_client.get_project_rules(username, project)
        rules_by_tool: dict[str, list[PolicyRule]] = {}
        for rule_dict in raw_rules:
            rule = PolicyRule.form_dict(rule_dict)
            rules_by_tool.setdefault(rule.tool, []).append(rule)

        # GATE 1: Deterministic Policy Check (per-project YAML rules; unconfigured tools are denied)
        policy_decision = evaluate(
            tool_name=request.tool_name,
            arguments=request.arguments,
            rules_by_tool=rules_by_tool,
        )

        if policy_decision.decision == "block":
            reason = policy_decision.message or "Blocked by policy."
            await _log_guardrail_event(
                username=username,
                project=project,
                request=request,
                decision="blocked",
                rule=policy_decision.matched_policy or "yaml_policy",
                reason=reason,
                flags=[{"type": "policy_violation", "severity": 1.0, "reason": reason}],
            )
            return EvaluationResponse(
                action="block",
                reason=reason,
                cached_result=None,
            )

        if policy_decision.decision == "review":
            return await review_call(username, project, request, policy_decision, raw_rules)
        if request.approval_id:
            return EvaluationResponse(action="block", reason="Policy no longer matches this approval.")
        if not request.cacheable or not await mongo_client.users.find_one(
            {"username": username, "credits": {"$gt": 0}}, {"_id": 1}
        ):
            return EvaluationResponse(action="allow", reason="Passed project policies.")

        # GATE 2: The Dedup / Cache Check
        cached_data = await dedup_cache.async_orchestrator(request, username=username, project=project)
        if cached_data is not MISS:
            reason = "Redundant tool call intercepted by verboX shared cache."
            await _log_guardrail_event(
                username=username,
                project=project,
                request=request,
                decision="cached",
                rule="redis_dedup_cache",
                reason=reason,
                result=cached_data if isinstance(cached_data, dict) else {"value": cached_data},
            )
            return EvaluationResponse(
                action="cache_hit",
                reason=reason,
                cached_result=cached_data,
            )

        # PASSED: The agent is clear to execute
        return EvaluationResponse(
            action="allow",
            reason="Passed Tier 1 policies and cache miss.",
            cached_result=None,
        )

    except Exception as exc:
        raise HTTPException(503, "Evaluation unavailable. Tool execution denied.") from exc
