# VerboX Python SDK

Install on Python 3.11+ with `python -m pip install --upgrade "verbox>=0.4.0"`. For local development, use `python -m pip install -e ./sdk` from the repository root. Use the matching API revision.

## Connect a project

1. In the dashboard, generate a **Runtime** key and a separate **Policy editor** key. Save each when shown.
2. Set `PROJECT_NAME=ops` and `VERBOX_KEY` in your agent runtime. Set `VERBOX_POLICY_KEY` only where you run `verbox push`. Use environment variables or an untracked `.env`. For local development set `VERBOX_BACKEND_URL=http://127.0.0.1:8000/api/v1` for both processes. Otherwise the SDK uses the hosted API.
3. Run `verbox init --project ops` from the project directory. Replace `.verbox/rules.yaml` with a policy. The SDK reads literal settings in `.verbox/config.py` without executing Python.

```yaml
rules:
  - policy: maximum_capacity
    tool: scale_cluster
    field: replicas
    operator: ">"
    value: 20
    action: block
    message: "Cluster limit is 20"
  - policy: elevated_capacity
    tool: scale_cluster
    field: replicas
    operator: ">"
    value: 10
    action: review
    message: "Confirm the increased capacity"
  - policy: read_metrics
    tool: read_metrics
    operator: always
    action: allow
    message: "Read metrics"
```

Run `verbox push --project ops`. Each push replaces the project rules. The CLI refuses missing and empty files. Operators are `>`, `<`, `>=`, `<=`, `==`, `!=` and `always`. Every guarded tool needs a rule. If a tool has allow rules, at least one must match. Block rules win over all other actions. A tool with only block or review rules passes if none match.

## Run a tool

```python
from verbox import guard, trace, new_trace_id, complete_trace, PolicyBlockedError

@guard(agent_id="ops", wait_seconds=60)
@trace(agent_id="ops")
def scale_cluster(replicas: int):
    return {"requested_replicas": replicas}  # Replace with your own validated call.

trace_id = new_trace_id()
try:
    print(scale_cluster(14))
except PolicyBlockedError as exc:
    print(exc)
else:
    complete_trace(trace_id)
```

Open **Review queue** in the same account and approve the request. A waiting agent polls and retries the identical action once. A value of 21 is blocked regardless of approvals. Approval expires 30 minutes from the request. Each attempt to use it is rechecked against the current policy.

For long-running orchestration, omit `wait_seconds`. Catch `ApprovalRequired` before `PolicyBlockedError`, checkpoint the original arguments and `exc.approval_id`, then resume after review. Use the same project and runtime key.

```python
from verbox import approval_status, use_approval

if approval_status(saved_id) == "approved":
    with use_approval(saved_id):
        scale_cluster(14)
```

Rejected, expired, changed and previously consumed requests cannot run. Missing keys, timeouts and unrecognized decisions stop execution. The old `VERBOX_FAIL_OPEN` setting is ignored. Set `VERBOX_TIMEOUT_SECONDS` to adjust the five-second per-request timeout for cold starts. Use `@tool` outside both decorators with LangChain.

## Audits and read caching

- `@trace` supports synchronous and async functions. It sends successful results to the API. The SDK waits for the ingestion response and the API runs the judge in the background. Telemetry failures do not authorize a tool or undo a completed call.
- One span costs one audit credit. `complete_trace` can use up to eight additional comparison credits. Call it once at the end of the run. Use `new_trace_id()` for each run.
- For repeatable reads only, set `cacheable=True` on both `@guard` and `@trace`. Identical arguments share a 60-second cache within an account and project. Never cache a mutation or share a cached result across permission boundaries.
- Serialize inputs as JSON. Exclude secrets and personal data. Enforce infrastructure permissions outside the SDK.
