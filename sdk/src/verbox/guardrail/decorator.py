import functools
from verbox.client.http_client import check_evaluation


class PolicyBlockedError(Exception):
    """Raised when verboX's Tier 1 policy check blocks a tool call."""
    pass


def guard(agent_id: str, api_key: str | None = None):
    """
    Decorator for a tool function. Before the real tool runs, calls verboX's /evaluate endpoint:
      - "block"     -> raises PolicyBlockedError, real tool never runs.
      - "cache_hit" -> returns the cached result directly, real tool never runs.
      - "allow"     -> runs the real tool normally.

    If `api_key` is omitted, reads `VERBOX_KEY` from the environment / `.env`.

    Usage:
        @guard(agent_id="remediation_engineer")
        def my_tool(...):
            ...
    """
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            tool_name = func.__name__
            arguments = kwargs if kwargs else {"args": args}

            decision = check_evaluation(
                agent_id=agent_id,
                tool_name=tool_name,
                arguments=arguments,
                api_key=api_key,
            )
            action = decision.get("action")

            if action == "block":
                raise PolicyBlockedError(decision.get("reason", "Blocked by verboX policy"))

            if action == "cache_hit":
                return decision.get("cached_result")

            return func(*args, **kwargs)

        return wrapper

    return decorator
