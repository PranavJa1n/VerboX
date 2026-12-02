import logging
import requests
from verbox.core.config import config

logger = logging.getLogger("verbox_sdk")


def _resolve_api_key(api_key: str | None) -> str:
    return (api_key if api_key is not None else config.api_key).strip()


def _resolve_project(project: str | None) -> str:
    return (project if project is not None else config.project_name).strip() or "default"


def check_evaluation(
    agent_id: str,
    tool_name: str,
    arguments: dict,
    api_key: str | None = None,
    project: str | None = None,
) -> dict:
    """
    Calls POST /evaluate with X-API-Key. Returns a dict with action/reason/cached_result.
    If API key is missing/invalid (401), logs a warning and allows the normal tool to run.
    """
    resolved_key = _resolve_api_key(api_key)
    if not resolved_key:
        logger.warning("VerboX api_key is empty - skipping guardrail, allowing '%s'", tool_name)
        return {
            "action": "allow",
            "reason": "Missing api_key - VerboX skipped, normal execution continued",
            "cached_result": None,
        }

    url = f"{config.backend_base_url}/evaluate/"
    payload = {
        "agent_id": agent_id,
        "tool_name": tool_name,
        "arguments": arguments,
        "policy": "system_defaults",
        "project": _resolve_project(project),
    }
    headers = {"X-API-Key": resolved_key}

    try:
        response = requests.post(url=url, json=payload, headers=headers, timeout=config.timeout_seconds)
        if response.status_code == 401:
            logger.warning("VerboX API key unauthorized (401) - skipping guardrail, allowing '%s'", tool_name)
            return {
                "action": "allow",
                "reason": "Invalid API key (401) - VerboX skipped, normal execution continued",
                "cached_result": None,
            }
        response.raise_for_status()
        return response.json()

    except requests.RequestException as exc:
        if config.fail_mode:
            logger.warning("Verbox backend unreachable for /evaluate (%s) - fail open, allowing '%s'", exc, tool_name)
            return {
                "action": "allow",
                "reason": f"verboX unreachable, failed open: {exc}",
                "cached_result": None,
            }
        raise


def send_trace(span: dict, api_key: str | None = None, project: str | None = None) -> dict | None:
    """
    Calls POST /traces with X-API-Key. Failures (including 401) are logged and swallowed.
    """
    resolved_key = _resolve_api_key(api_key)
    if not resolved_key:
        logger.warning("VerboX api_key is empty - trace dropped")
        return None

    payload = {**span, "project": span.get("project") or _resolve_project(project)}
    url = f"{config.backend_base_url}/traces/"
    headers = {"X-API-Key": resolved_key}

    try:
        response = requests.post(url=url, json=payload, headers=headers, timeout=config.timeout_seconds)
        if response.status_code == 401:
            logger.warning("VerboX API key unauthorized (401) - trace dropped")
            return None
        response.raise_for_status()
        return response.json()

    except requests.RequestException as exc:
        logger.warning("Verbox backend unreachable for /traces (%s) - span dropped", exc)
        return None


def complete_trace(trace_id: str, api_key: str | None = None, project: str | None = None) -> dict | None:
    """
    Calls POST /traces/{trace_id}/complete with X-API-Key, triggering Module 2 contradiction pass.
    """
    resolved_key = _resolve_api_key(api_key)
    if not resolved_key:
        logger.warning("VerboX api_key is empty - complete_trace skipped")
        return None

    url = f"{config.backend_base_url}/traces/{trace_id}/complete"
    headers = {"X-API-Key": resolved_key}
    params = {"project": _resolve_project(project)}

    try:
        response = requests.post(url=url, headers=headers, params=params, timeout=config.timeout_seconds)
        if response.status_code == 401:
            logger.warning("VerboX API key unauthorized (401) - complete_trace skipped")
            return None
        response.raise_for_status()
        return response.json()

    except requests.RequestException as exc:
        logger.warning("Verbox backend unreachable for /traces/complete (%s).", exc)
        return None


def push_policies(rules: list[dict], api_key: str | None = None, project: str | None = None) -> dict:
    """
    Uploads policy rules for the project to PUT /projects/{project}/rules.
    """
    resolved_key = _resolve_api_key(api_key)
    if not resolved_key:
        raise RuntimeError("Missing VERBOX_KEY in .env or api_key argument.")

    resolved_project = _resolve_project(project)
    url = f"{config.backend_base_url}/projects/{resolved_project}/rules"
    headers = {"X-API-Key": resolved_key, "Content-Type": "application/json"}
    response = requests.put(
        url=url,
        json={"rules": rules},
        headers=headers,
        timeout=max(config.timeout_seconds, 15.0),
    )
    response.raise_for_status()
    return response.json()
