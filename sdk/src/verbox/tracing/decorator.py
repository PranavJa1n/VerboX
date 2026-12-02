import functools
import uuid
from datetime import datetime, timezone
from verbox.client.http_client import send_trace
from verbox.core.context import get_trace_id


def trace(agent_id: str, api_key: str | None = None, project: str | None = None):
    """
    Decorator for a tool function. Runs the real function,
    then sends a span describing what happened to verboX's /traces endpoint.
    Never affects the wrapped function's return value or exceptions.

    If `api_key` / `project` are omitted, reads `VERBOX_KEY` and `PROJECT_NAME` from `.env`.
    """
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            span_id = str(uuid.uuid4())
            start_time = datetime.now(timezone.utc)

            result = func(*args, **kwargs)

            end_time = datetime.now(timezone.utc)

            span = {
                "trace_id": get_trace_id(),
                "span_id": span_id,
                "agent_id": agent_id,
                "gen_ai.operation.name": "tool_call",
                "gen_ai.tool.name": func.__name__,
                "gen_ai.tool.call.arguments": kwargs if kwargs else {"args": args},
                "gen_ai.tool.call.result": result,
                "start_time": start_time.isoformat(),
                "end_time": end_time.isoformat(),
            }

            send_trace(span, api_key=api_key, project=project)

            return result

        return wrapper

    return decorator
