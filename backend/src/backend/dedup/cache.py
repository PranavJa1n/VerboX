import json
import hashlib
import asyncio
from backend.dedup.redis_client import RedisClient
from backend.schemas.evaluate import EvaluationRequest

MISS = object()


class Cache:
    def __init__(self):
        self.client = RedisClient()

    def normalized(self, arguments):
        """Recursively sort the dictionary keys alphabetically."""
        if isinstance(arguments, dict):
            return {k: self.normalized(v) for k, v in sorted(arguments.items())}
        elif isinstance(arguments, list):
            return [self.normalized(v) for v in arguments]
        return arguments

    def get_cache(
        self, tool_name: str, norm_args: dict, username: str = "default", project: str = "default"
    ) -> str:
        """Generate cache key using username + project + hash(tool_name + normalized(arguments))"""
        arg_str = json.dumps(norm_args)
        data_to_hash = f"{tool_name}:{arg_str}".encode("utf-8")
        return f"{username}:{project}:{hashlib.sha256(data_to_hash).hexdigest()}"

    async def async_orchestrator(
        self, request: EvaluationRequest, username: str = "default", project: str = "default"
    ):
        """Intercepts the tool request, atomically claims execution rights, or returns cached data."""
        # 1. Normalize and hash the input from the Pydantic model
        norm_args = self.normalized(request.arguments)
        key = "read-v2:" + self.get_cache(request.tool_name, norm_args, username=username, project=project)

        for attempt in range(13):
            result = await asyncio.to_thread(self.client.get, key)
            if result and not str(result).startswith("CLAIMED_BY_"):
                await asyncio.to_thread(self.client.increment_duplicate_counter, username, project)
                return json.loads(result)
            if attempt == 0 and not result:
                claimed = await asyncio.to_thread(
                    self.client.setnx, key, "CLAIMED_BY_" + request.agent_id, 30
                )
                if claimed:
                    return MISS
            await asyncio.sleep(0.2)
        raise TimeoutError("Another call is still running")

    def save_result(
        self,
        request: EvaluationRequest,
        result_data: dict,
        username: str = "default",
        project: str = "default",
    ):
        """Called by the agent after it finishes executing the tool to resolve the claim."""
        norm_args = self.normalized(request.arguments)
        key = "read-v2:" + self.get_cache(request.tool_name, norm_args, username=username, project=project)

        # Overwrite the 'CLAIMED_BY_...' string with the actual JSON payload
        self.client.set(key, json.dumps(result_data))
