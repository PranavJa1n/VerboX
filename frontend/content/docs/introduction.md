# What is VerboX?

VerboX checks AI agents’ tool calls before they run. Define which actions can proceed, which need a human, and which must stop. Then trace what happened.

## How it works

Imagine an agent that scales a cluster. It can request up to 10 replicas on its own. Requests for 11–20 need approval. Anything above 20 is blocked.

1. **Check the call.** The `@guard` decorator sends the tool name and arguments to VerboX. Your project’s [policy rules](/docs/policies) decide what happens.
2. **Pause for review.** A person can approve one matching retry in the [Review queue](/docs/approvals). A hard block always wins.
3. **Record the result.** With `@trace`, a successful call sends its inputs and output for an [audit](/docs/tracing). This step happens after the tool returns.

## Install the SDK

Start in a virtual environment with Python 3.11 or later. The [Python package](https://pypi.org/project/verbox/) includes the command-line tools.

```bash
python -m pip install --upgrade verbox
```

## Your first tool

Wrap the function that actually performs the action. Put `@guard` above `@trace` so a blocked call never reaches the function. This example only returns the requested count.

```python
from verbox import guard, trace

@guard(agent_id="ops", wait_seconds=60)
@trace(agent_id="ops")
def scale_cluster(replicas: int):
    return {"requested_replicas": replicas}
```

Before calling the function, follow the [quickstart](/docs/quickstart) to create keys and publish the matching policy. VerboX blocks tools without a rule in the selected project.

## Where to go next

- [Build your first project](/docs/quickstart) and test all three outcomes.
- [Connect LangChain and LangGraph](/docs/langchain) to guard tools inside an existing agent.
- [Understand credits](/docs/credits) before you start sending traces. Policy checks and human approvals are free.
