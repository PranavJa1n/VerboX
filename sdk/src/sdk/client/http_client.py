import logging
import requests
from sdk.core.config import config

logger = logging.getLogger("verbox_sdk")


def check_evaluation(agent_id: str, tool_name: str, arguments: dict, api_key: str) -> dict:
    """
    Calls POST /evaluate with X-API-Key. Returns a dict with action/reason/cached_result.
    If API key is missing/invalid (401), logs a warning and allows the normal tool to run.
    """
    if not api_key:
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
    }
    headers = {"X-API-Key": api_key}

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


def send_trace(span: dict, api_key: str) -> dict | None:
    """
    Calls POST /traces with X-API-Key. Failures (including 401) are logged and swallowed.
    """
    if not api_key:
        logger.warning("VerboX api_key is empty - trace dropped")
        return None

    url = f"{config.backend_base_url}/traces/"
    headers = {"X-API-Key": api_key}

    try:
        response = requests.post(url=url, json=span, headers=headers, timeout=config.timeout_seconds)
        if response.status_code == 401:
            logger.warning("VerboX API key unauthorized (401) - trace dropped")
            return None
        response.raise_for_status()
        return response.json()

    except requests.RequestException as exc:
        logger.warning("Verbox backend unreachable for /traces (%s) - span dropped", exc)
        return None


def complete_trace(trace_id: str, api_key: str) -> dict | None:
    """
    Calls POST /traces/{trace_id}/complete with X-API-Key, triggering Module 2 contradiction pass.
    """
    if not api_key:
        logger.warning("VerboX api_key is empty - complete_trace skipped")
        return None

    url = f"{config.backend_base_url}/traces/{trace_id}/complete"
    headers = {"X-API-Key": api_key}

    try:
        response = requests.post(url=url, headers=headers, timeout=config.timeout_seconds)
        if response.status_code == 401:
            logger.warning("VerboX API key unauthorized (401) - complete_trace skipped")
            return None
        response.raise_for_status()
        return response.json()

    except requests.RequestException as exc:
        logger.warning("Verbox backend unreachable for /traces/complete (%s).", exc)
        return None
