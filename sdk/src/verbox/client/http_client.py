import logging
import os
from urllib.parse import quote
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
    approval_id: str | None = None,
    cacheable: bool = False,
) -> dict:
    """Only a valid decision from the control plane can authorize execution."""
    resolved_key = _resolve_api_key(api_key)
    if not resolved_key:
        return {"action": "block", "reason": "Missing VerboX API key."}
    payload = {
        "agent_id": agent_id,
        "tool_name": tool_name,
        "arguments": arguments,
        "project": _resolve_project(project),
        "approval_id": approval_id,
        "cacheable": cacheable,
    }
    try:
        response = requests.post(
            url=f"{config.backend_base_url}/evaluate/",
            json=payload,
            headers={"X-API-Key": resolved_key},
            timeout=config.timeout_seconds,
            allow_redirects=False,
        )
        if response.status_code == 200:
            data = response.json()
            if isinstance(data, dict) and data.get("action") in ("allow", "block", "cache_hit"):
                return data
    except (requests.RequestException, ValueError, TypeError):
        logger.warning("VerboX evaluation unavailable")
    return {"action": "block", "reason": "No valid VerboX decision. Check credentials and service health."}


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
        response = requests.post(
            url=url, json=payload, headers=headers, timeout=config.timeout_seconds, allow_redirects=False
        )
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

    url = f"{config.backend_base_url}/traces/{quote(trace_id, safe='')}/complete"
    headers = {"X-API-Key": resolved_key}
    params = {"project": _resolve_project(project)}

    try:
        response = requests.post(
            url=url, headers=headers, params=params, timeout=config.timeout_seconds, allow_redirects=False
        )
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
    resolved_key = (api_key or os.getenv("VERBOX_POLICY_KEY", "")).strip()
    if not resolved_key:
        raise RuntimeError("Missing VERBOX_POLICY_KEY in .env or api_key argument.")

    resolved_project = _resolve_project(project)
    url = f"{config.backend_base_url}/projects/{quote(resolved_project, safe='')}/rules"
    headers = {"X-API-Key": resolved_key, "Content-Type": "application/json"}
    response = requests.put(
        url=url,
        json={"rules": rules},
        headers=headers,
        allow_redirects=False,
        timeout=max(config.timeout_seconds, 15.0),
    )
    response.raise_for_status()
    return response.json()


def approval_status(approval_id: str, api_key: str | None = None) -> str:
    """Read status only. An approved action must still pass evaluation on retry."""
    key = _resolve_api_key(api_key)
    if not key:
        raise ValueError("Missing VerboX API key.")
    response = requests.get(
        f"{config.backend_base_url}/approvals/{quote(approval_id, safe='')}",
        headers={"X-API-Key": key},
        timeout=config.timeout_seconds,
        allow_redirects=False,
    )
    response.raise_for_status()
    return response.json()["status"]
