# verbox

Behavioral governance, policy-as-code guardrails, and telemetry SDK for autonomous AI agents.

## Installation

```bash
pip install verbox
```

## Quickstart

Add your verboX project name and API key to your `.env` file:

```env
PROJECT_NAME="pixos"
VERBOX_KEY="vbx_live_..."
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

You can also pass `api_key="vbx_live_..."` or `project="pixos"` explicitly to `@guard`, `@trace`, or `complete_trace`.
