# verbox

Behavioral governance, policy-as-code guardrails, and telemetry SDK for autonomous AI agents.

## Installation

```bash
pip install verbox
```

## Quickstart

Set your API key and backend URL in `.env` (or environment variables):

```env
VERBOX_KEY="vbx_live_..."
VERBOX_BACKEND_URL="https://verbox-backend.blackpond-d6fc90cf.eastus.azurecontainerapps.io/api/v1"
VERBOX_FAIL_OPEN="true"
```

Decorate your agent tools with `@guard` and `@trace`:

```python
from verbox import guard, trace, new_trace_id, complete_trace, PolicyBlockedError

trace_id = new_trace_id()

@guard(agent_id="remediation_engineer")
@trace(agent_id="remediation_engineer")
def scale_asg_tool(asg_name: str, new_capacity: int):
    return {"asg_name": asg_name, "new_capacity": new_capacity}

# When the swarm finishes a run:
complete_trace(trace_id)
```

You can also pass `api_key="vbx_live_..."` explicitly to `@guard`, `@trace`, or `complete_trace`.
