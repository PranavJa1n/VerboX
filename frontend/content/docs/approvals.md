# Human approval

A review rule pauses a tool before it runs. The person in the loop can approve one specific call or reject it from the dashboard.

## Review a request

Open **Review queue** in the [dashboard](/) and select the agent’s project. Check the tool, arguments and reason before choosing **Approve** or **Reject**. An approval permits one retry. The dashboard itself never executes the function.

An approval expires 30 minutes after the original request. Rejection, expiry, a changed request or an already consumed approval prevents execution. The ticket is also tied to the project’s complete ruleset. If the rules change, request a new decision.

## Wait for a reviewer

For short pauses, set `wait_seconds`. The SDK checks the approval status about every three seconds and rechecks the call after approval. Here the agent waits for up to one minute.

```python
from verbox import guard

@guard(agent_id="ops", wait_seconds=60)
def scale_cluster(replicas: int):
    return {"requested_replicas": replicas}
```

If the wait ends while the request is pending, the SDK raises `ApprovalRequired`. A rejected request raises `PolicyBlockedError`. The wait is capped at 30 minutes.

## Resume a saved request

For longer workflows, omit `wait_seconds`. Catch `ApprovalRequired` first because it is a subclass of `PolicyBlockedError`. Save the ticket and original arguments in your workflow state. This example uses the guarded function from the [quickstart](/docs/quickstart).

```python
from verbox import ApprovalRequired, PolicyBlockedError

def request_scale(count):
    try:
        return scale_cluster(count)
    except ApprovalRequired as exc:
        return {"approval_id": exc.approval_id, "replicas": count}
    except PolicyBlockedError as exc:
        return {"blocked": str(exc)}
```

After a decision, use the original project, Runtime key, agent, tool and arguments. Pass the saved ID only around the matching call.

```python
from verbox import approval_status, use_approval

def resume_scale(saved):
    ticket = saved["approval_id"]
    status = approval_status(ticket)
    if status != "approved":
        return {"status": status}
    try:
        with use_approval(ticket):
            return scale_cluster(saved["replicas"])
    except PolicyBlockedError as exc:
        return {"blocked": str(exc)}
```

## Approval or audit feedback?

Approval happens before execution. Feedback on an [audit](/docs/tracing) helps assess a result that already exists. Correcting an audit cannot authorize or undo a tool call.
