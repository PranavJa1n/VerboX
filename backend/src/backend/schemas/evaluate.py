from pydantic import BaseModel, Field
from typing import Any, Dict, Optional, Literal


class EvaluationRequest(BaseModel):
    agent_id: str = Field(
        ...,
        min_length=1,
        max_length=160,
        description="The unique identifier of the agent in the swarm (e.g., 'pixos_telemetry_agent').",
    )
    tool_name: str = Field(
        ...,
        min_length=1,
        max_length=160,
        description="The exact name of the registered tool the agent is attempting to call.",
    )
    arguments: Dict[str, Any] = Field(
        default_factory=dict, description="The JSON payload/arguments the agent generated for the tool."
    )
    policy: str = Field(
        default="system_defaults",
        description="The name of the YAML policy ruleset to evaluate this action against.",
    )
    approval_id: Optional[str] = Field(default=None, min_length=32, max_length=32)
    cacheable: bool = False
    project: str = Field(
        max_length=60, default="default", description="Project name for isolating telemetry & metrics."
    )


class EvaluationResponse(BaseModel):
    approval_id: Optional[str] = None
    action: Literal["allow", "block", "cache_hit"] = Field(
        ...,
        description="The definitive Tier 1 decision. 'allow' proceeds to execution, 'block' stops it, 'cache_hit' returns data.",
    )
    reason: str = Field(
        ..., description="The human-readable explanation for the decision, fed back to the agent's context."
    )
    cached_result: Optional[Any] = Field(
        default=None, description="The resolved tool payload if a duplicate intent was intercepted."
    )
