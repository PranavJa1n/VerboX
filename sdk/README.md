# verbox

Behavioral governance, policy-as-code guardrails, and telemetry SDK for autonomous AI agents.

## Installation

```bash
pip install verbox
```

## Quickstart

Add your verboX project name and API key to your `.env` file:

```env
PROJECT_NAME="my-agent-app"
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

## Optional: Custom Tier 1 Policies (`.verbox/config.py`)

If you want deterministic YAML policy guardrails for your project, initialize `.verbox/`:

```bash
verbox init --project my-agent-app
```

This creates `.verbox/config.py` and `.verbox/rules.yaml`:

```python
# .verbox/config.py
PROJECT_NAME = "my-agent-app"
POLICY_FILES = ["./rules.yaml"]
```

Edit `.verbox/rules.yaml` and sync your rules to verboX:

```bash
verbox push
```

Projects without pushed rules allow all calls through Tier 1 and still receive Redis deduplication and Tier 2 LLM auditing.
