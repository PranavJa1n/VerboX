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

Select your project in the [dashboard](/). Open **Decisions** or **Review queue** and choose **View trace** to inspect the call in context. Check the original result before submitting feedback. A policy block can happen before a tool runs, so it may have no recorded span.

In **Trace map**, each row shows one tool call. The bar starts when the call began and its length shows how long the call took. Calls can overlap. The elapsed time runs from the earliest start to the latest end, including gaps. An agent change alone does not establish a handoff. **No audit** means VerboX has no verdict for that call yet.

Expand a call and open **IDs and exact timing** to copy the trace ID for the run or the span ID for the individual call. You can search recent decisions by either ID. Paste the full trace ID in **Recent traces** to open an older run. The timeline shows up to the first 200 calls.
