# Read caching

Let agents reuse a recent result for an identical read. A cache hit skips the underlying tool, so only opt in when repeating the call has no side effects.

## Enable caching

Set `cacheable=True` on both decorators. The guard checks for a cached result and the trace supplies the result after a fresh read. Publish a matching [read policy](/docs/policies#anatomy-of-a-rule) first.

```python
from verbox import guard, trace

@guard(agent_id="monitor", cacheable=True)
@trace(agent_id="monitor", cacheable=True)
def read_metrics(environment: str):
    return {"environment": environment, "cpu_percent": 32}

print(read_metrics("staging"))
print(read_metrics(environment="staging"))
```

## What makes a match?

VerboX checks policy before looking up cached data. The account, project, tool name and normalized arguments must match. The SDK binds positional and keyword arguments and applies defaults. Dictionary key order does not change the match.

Results have a 60-second lifetime. Different agents within the project can reuse a matching result. At zero [credits](/docs/credits), policy checks still apply and the cache lookup is skipped.

## When to avoid caching

Keep caching off for writes, transactions, live safety checks and results that depend on hidden user permissions. If two callers with identical arguments should see different data, the tool is unsuitable for this shared cache.
