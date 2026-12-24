# LangChain and LangGraph

Keep the tool boundary consistent across a single LangChain call and a long-running LangGraph workflow. VerboX runs inside the Python function wrapper.

## Wrap a LangChain tool

In an environment with `langchain-core` and `verbox` installed, put `@tool` outermost, then `@guard`, then `@trace`. Keep a docstring so LangChain can describe the tool. Publish the [quickstart rules](/docs/quickstart#define-the-policy) in the same project first.

```python
from langchain_core.tools import tool
from verbox import ApprovalRequired, PolicyBlockedError, guard, trace

@tool
@guard(agent_id="ops")
@trace(agent_id="ops")
def scale_cluster(replicas: int) -> dict:
    """Preview the requested cluster size."""
    return {"requested_replicas": replicas}
```

## Handle a LangGraph pause

Use a node that catches policy decisions before they reach a generic tool error handler. This node returns a state update. Declare the returned fields in your graph state and route a pending request to a checkpoint instead of automatically retrying it.

```python
def scale_node(state):
    args = {"replicas": state["replicas"]}
    try:
        return {"result": scale_cluster.invoke(args)}
    except ApprovalRequired as exc:
        return {"approval_id": exc.approval_id, "saved_args": args}
    except PolicyBlockedError as exc:
        return {"blocked": str(exc)}
```

On resume, [check the saved approval](/docs/approvals#resume-a-saved-request) and invoke `scale_cluster.invoke(saved_args)` inside `use_approval(ticket)`. End a denied branch without calling the underlying function.

## Trace multiple agents

Call `new_trace_id()` before invoking the graph, propagate the ID to remote workers and call `complete_trace(run_id)` once after the final node. Use a different `agent_id` for each role to distinguish agents in **Trace map**.

## Debug a missing rule

Every guarded tool needs coverage, including telemetry and other read-only tools. The YAML `tool` must match the Python function name even if the framework exposes a different name. See [missing tool policy](/docs/troubleshooting#missing-tool-policy) if the first read stops the graph.
