import asyncio
import functools
import inspect
import time
from contextlib import contextmanager
from contextvars import ContextVar

from verbox.client.http_client import approval_status, check_evaluation
from verbox.core.context import tool_arguments

_approval = ContextVar("verbox_approval", default=None)


class PolicyBlockedError(Exception):
    """The tool did not execute."""


class ApprovalRequired(PolicyBlockedError):
    def __init__(self, approval_id: str, reason: str):
        self.approval_id = approval_id
        super().__init__(reason)


@contextmanager
def use_approval(approval_id: str):
    """Retry the same call after a dashboard approval. The server consumes it once."""
    token = _approval.set(approval_id)
    try:
        yield
    finally:
        _approval.reset(token)


def guard(
    agent_id: str,
    api_key: str | None = None,
    project: str | None = None,
    *,
    cacheable=False,
    wait_seconds: float = 0,
):
    def decorator(func):
        def evaluate(args, kwargs):
            values = tool_arguments(func, args, kwargs)

            def check(ticket):
                return check_evaluation(
                    agent_id, func.__name__, values, api_key, project, approval_id=ticket, cacheable=cacheable
                )

            decision = check(_approval.get())
            ticket = decision.get("approval_id")
            if ticket and wait_seconds > 0:
                deadline = time.monotonic() + min(wait_seconds, 1800)
                while time.monotonic() < deadline:
                    status = approval_status(ticket, api_key)
                    if status == "approved":
                        decision = check(ticket)
                        break
                    if status != "pending":
                        raise PolicyBlockedError(f"Approval {status}.")
                    time.sleep(min(3, max(0, deadline - time.monotonic())))
            if decision.get("approval_id"):
                raise ApprovalRequired(decision["approval_id"], decision["reason"])
            if decision.get("action") == "allow":
                return True, None
            if decision.get("action") == "cache_hit" and cacheable:
                return False, decision.get("cached_result")
            raise PolicyBlockedError(decision.get("reason", "Execution denied"))

        if inspect.iscoroutinefunction(func):

            @functools.wraps(func)
            async def async_wrapper(*args, **kwargs):
                allowed, cached = await asyncio.to_thread(evaluate, args, kwargs)
                return await func(*args, **kwargs) if allowed else cached

            return async_wrapper

        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            allowed, cached = evaluate(args, kwargs)
            return func(*args, **kwargs) if allowed else cached

        return wrapper

    return decorator
