# Tracing and audits

A trace groups tool calls from one agent run. Each successful traced call produces a span with arguments, result, timing, agent and tool name.

## Start a trace

Call `new_trace_id()` once before dispatching the run. It creates an ID and sets it in the current Python context. In another worker, restore that ID with `set_trace_id(run_id)` before calling tools.

```python
from verbox import new_trace_id, get_trace_id

run_id = new_trace_id()
assert get_trace_id() == run_id
```

## Record a tool call

Place `@trace` directly above the function and `@guard` outside it. Both support synchronous and asynchronous tools. Make sure the project has a matching rule for `read_metrics`.

```python
from verbox import guard, trace

@guard(agent_id="monitor")
@trace(agent_id="monitor")
def read_metrics(environment: str):
    return {"environment": environment, "cpu_percent": 32}
```

The SDK waits for the ingestion response. The audit runs in the background. An ingestion failure cannot undo a completed tool call.

> Use JSON-compatible values. Keep secrets and personal data out of arguments and results. The guard also sends arguments for policy evaluation.

## Complete the run

Once all tools finish, send the trace ID for cross-call comparisons. Call `complete_trace` once per run in the same project.

```python
from verbox import complete_trace

result = read_metrics("staging")
complete_trace(run_id)
```

One span costs one audit credit. Completing a trace can use up to eight additional [comparison credits](/docs/credits).

## Inspect an audit

Select the project in the [dashboard](/). Use **Trace map** to follow the run across agents and **Decisions** to inspect individual calls. Check the original tool result before submitting feedback on a verdict.
