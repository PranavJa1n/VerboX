import asyncio
import functools
import inspect
import logging
import uuid
from datetime import datetime, timezone

from verbox.client.http_client import send_trace
from verbox.core.context import get_trace_id, tool_arguments


def trace(agent_id: str, api_key: str | None = None, project: str | None = None, *, cacheable=False):
    def decorator(func):
        def record(start, trace_id, args, kwargs, result):
            try:
                send_trace(
                    {
                        "trace_id": trace_id,
                        "span_id": str(uuid.uuid4()),
                        "agent_id": agent_id,
                        "gen_ai.operation.name": "tool_call",
                        "gen_ai.tool.name": func.__name__,
                        "gen_ai.tool.call.arguments": tool_arguments(func, args, kwargs),
                        "gen_ai.tool.call.result": result,
                        "cacheable": cacheable,
                        "start_time": start.isoformat(),
                        "end_time": datetime.now(timezone.utc).isoformat(),
                    },
                    api_key=api_key,
                    project=project,
                )
            except (TypeError, ValueError):
                logging.getLogger("verbox_sdk").warning("Unable to serialize tool telemetry")

        if inspect.iscoroutinefunction(func):

            @functools.wraps(func)
            async def async_wrapper(*args, **kwargs):
                start = datetime.now(timezone.utc)
                result = await func(*args, **kwargs)
                await asyncio.to_thread(record, start, get_trace_id(), args, kwargs, result)
                return result

            return async_wrapper

        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            start = datetime.now(timezone.utc)
            result = func(*args, **kwargs)
            record(start, get_trace_id(), args, kwargs, result)
            return result

        return wrapper

    return decorator
