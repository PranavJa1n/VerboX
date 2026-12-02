# verbox

**Behavioral governance, policy-as-code guardrails, and telemetry SDK for autonomous AI agent swarms.**

`verbox` intercepts tool calls before execution (deterministic YAML policy checks + Redis semantic deduplication) and streams OpenTelemetry-style spans after execution for asynchronous LLM auditing and multi-agent contradiction detection.

---

## 1. Installation

```bash
pip install verbox
```

Requires Python `>=3.11`.

---

## 2. Create an Account & Add Your API Key

1. Sign up or log in on the **verboX Dashboard**.
2. Click **API Key** in the header to generate your `vbx_live_...` key.
3. Create a project in the dashboard (using the **Project** switcher `+` button) or pick a project name such as `"my-swarm"`.
4. Add `PROJECT_NAME` and `VERBOX_KEY` to your project's `.env` file:

```env
PROJECT_NAME="my-swarm"
VERBOX_KEY="vbx_live_..."
```

> Both variables are read automatically from `.env` or your environment—no hardcoded keys needed in Python code.

---

## 3. Instrument Your AI Swarm

Wrap your agent tools with `@guard` (pre-execution policy & dedup gate) and `@trace` (post-execution span telemetry), and wrap each swarm run with `new_trace_id()` and `complete_trace(trace_id)`:

```python
from verbox import (
    PolicyBlockedError,
    complete_trace,
    guard,
    new_trace_id,
    trace,
)

# 1. Start a shared trace for the swarm run
trace_id = new_trace_id()

# 2. Decorate your agent tools
@guard(agent_id="remediation_engineer")
@trace(agent_id="remediation_engineer")
def scale_asg_tool(asg_name: str, new_capacity: int) -> dict:
    return {"asg_name": asg_name, "new_capacity": new_capacity, "status": True}

@guard(agent_id="telemetry_analyst")
@trace(agent_id="telemetry_analyst")
def get_metrics_tool(instance_id: str) -> dict:
    return {"cpu_util": 72.4, "memory_util": 61.0}

# 3. Handle policy blocks cleanly (or let your agent framework catch PolicyBlockedError)
try:
    scale_asg_tool(asg_name="prod-asg", new_capacity=15)
except PolicyBlockedError as exc:
    print(f"Blocked by verboX policy: {exc}")

# 4. Trigger multi-agent contradiction detection once the swarm run finishes
complete_trace(trace_id)
```

### Using with LangChain / LangGraph `@tool`

Place `@tool` as the **outermost** decorator so LangChain preserves the tool schema:

```python
from langchain.tools import tool
from verbox import guard, trace

@tool
@guard(agent_id="remediation_engineer")
@trace(agent_id="remediation_engineer")
def scale_asg_tool(asg_name: str, new_capacity: int) -> dict:
    """Scale an Auto Scaling Group to new_capacity."""
    return {"asg_name": asg_name, "new_capacity": new_capacity}
```

### How `@guard` and `@trace` behave

| Decorator | When it runs | Behavior |
| :--- | :--- | :--- |
| **`@guard(agent_id=...)`** | Before tool execution | Evaluates Tier 1 policies and Redis dedup cache: raises `PolicyBlockedError` on `block`, returns cached output on `cache_hit`, or executes the tool on `allow`. |
| **`@trace(agent_id=...)`** | After tool execution | Captures arguments, result, timestamps, and `trace_id`, then sends the span asynchronously for Tier 2 LLM auditing. |
| **`complete_trace(trace_id)`** | End of swarm run | Runs the batch multi-agent contradiction pass across all spans in `trace_id`. |

---

## 4. Custom Tier 1 Policies (`.verbox/config.py`)

Each project has **isolated policies**—by default a new project has **no block rules** (all calls pass Tier 1 and still get Redis dedup + Tier 2 LLM auditing).

To define deterministic YAML guardrails for a project:

1. Initialize `.verbox/` in your project root:
   ```bash
   verbox init --project my-swarm
   ```
   This creates `.verbox/config.py` and `.verbox/rules.yaml`:
   ```python
   # .verbox/config.py
   PROJECT_NAME = "my-swarm"
   POLICY_FILES = ["./rules.yaml"]
   ```

2. Add rules to `.verbox/rules.yaml`:
   ```yaml
   rules:
     - policy: max_automated_asg_scaling
       tool: scale_asg_tool
       field: new_capacity
       operator: ">"
       value: 10
       action: block
       message: "Automated Scaling exceeds 10 instances"

     - policy: require_approval_for_delete
       tool: delete_database_tool
       operator: "always"
       action: block
       message: "Database deletion requires human approval"
   ```
   Supported operators: `>`, `<`, `>=`, `<=`, `==`, `!=`, `always` (`field` and `value` are optional when `operator: "always"`).

3. Sync your policies to verboX:
   ```bash
   verbox push
   ```
   Run `verbox push` whenever you edit your YAML files.

---

## 5. Configuration Reference

| Variable / Argument | Default | Description |
| :--- | :--- | :--- |
| `VERBOX_KEY` | `""` | Your `vbx_live_...` API key from the dashboard (`VERBOX_API_KEY` also supported). |
| `PROJECT_NAME` | `"default"` | Project name to isolate telemetry, dedup cache, and policies (`VERBOX_PROJECT` also supported). |
| `VERBOX_TIMEOUT_SECONDS` | `5.0` | HTTP request timeout in seconds (`15.0` recommended on serverless cold starts). |
| `VERBOX_FAIL_OPEN` | `"true"` | If `"true"`, allows tools to execute if the backend is unreachable or returns `401`. |

You can also override `api_key` or `project` per call:

```python
@guard(agent_id="finops_agent", project="troy", api_key="vbx_live_...")
@trace(agent_id="finops_agent", project="troy", api_key="vbx_live_...")
def check_budget(department: str) -> bool:
    ...
```
