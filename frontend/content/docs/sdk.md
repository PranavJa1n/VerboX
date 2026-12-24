# Python SDK

The `verbox` package exposes decorators, trace helpers and approval controls. These examples target Python 3.11+ with SDK 0.4.0.

## @guard

Check a call before execution. The required `agent_id` labels the caller. Optional `api_key` and `project` override runtime settings. The last two arguments are keyword-only.

```python
@guard(agent_id="ops", cacheable=False, wait_seconds=0)
```

An allow decision calls the function. A cache hit returns the stored value for an opted-in read. A missing key, invalid decision or unavailable evaluation service blocks execution. A pending review raises `ApprovalRequired` with an `approval_id`.

## @trace

Capture a successful return value and its inputs. Optional `api_key` and `project` select the destination. Place the guard above this decorator when using both.

```python
@trace(agent_id="ops", cacheable=False)
```

Set `cacheable=True` only for [repeatable reads](/docs/caching). Use the same setting on the guard.

## Trace helpers

- `new_trace_id()` creates and registers a trace ID for a new run.
- `get_trace_id()` returns the current ID, creating one if needed.
- `set_trace_id(trace_id)` restores a known run in another context.
- `complete_trace(trace_id)` requests comparison of the run’s claims. It can return `None` if the request fails.

## Approval helpers

- `approval_status(approval_id)` reads the current state. A lookup does not execute the tool.
- `use_approval(approval_id)` supplies the ticket inside a Python `with` block. Retry only the saved call.
- `ApprovalRequired` extends `PolicyBlockedError`. Handle pending reviews first, then catch other denials. See [resume a saved request](/docs/approvals#resume-a-saved-request).

## Environment variables

- `VERBOX_KEY` supplies the Runtime key. `VERBOX_API_KEY` is a fallback.
- `VERBOX_POLICY_KEY` authorizes publishing from a trusted environment.
- `PROJECT_NAME` selects the project. See [project precedence](/docs/api-keys#choose-a-project).
- `VERBOX_TIMEOUT_SECONDS` sets the default HTTP timeout in seconds. The default is 5. Policy pushes use at least 15 seconds.
- `VERBOX_BACKEND_URL` overrides the hosted API base URL, including `/api/v1`.
