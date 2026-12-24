# Quickstart

Run a guarded Python function and see three different outcomes. The example sends real checks to VerboX but never changes infrastructure.

## Install VerboX

Use Python 3.11 or later. Start in a new directory and use a fresh project name. These commands use a macOS or Linux shell.

```bash
mkdir verbox-demo && cd verbox-demo
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade verbox
verbox init --project verbox-demo
```

The CLI creates `.verbox/config.py` and `.verbox/rules.yaml`. Run the remaining commands from this directory.

## Create two keys

[Sign up](/login?mode=signup) or [log in](/login). In **API keys**, generate a **Runtime** key. Copy it to a secret store before you close the dialog. Reopen it to generate and save a **Policy editor** key for publishing.

If your team already has keys, use those through your [secret store](/docs/api-keys). Rotating a key immediately invalidates the old one.

## Define the policy

Replace the contents of `.verbox/rules.yaml` with these rules. The tool name matches the Python function below.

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
```

## Publish the rules

> Each push replaces every rule in the target project. Use a new demo project and keep your editor key out of the agent environment.

In a trusted publishing shell, inject the **Policy editor** key as `VERBOX_POLICY_KEY`. For a local test, this command prompts for it without saving it to your shell history. Enter the key at the hidden prompt.

```bash
(
  VERBOX_POLICY_KEY=$(python -c 'import getpass; print(getpass.getpass("Policy editor key: "))')
  export VERBOX_POLICY_KEY
  verbox push --project verbox-demo
)
```

If your secret store already sets `VERBOX_POLICY_KEY`, run `verbox push --project verbox-demo` instead. Check the CLI output for two synced rules.

## Run the example

Save this as `demo.py`. The script asks for the **Runtime** key before importing the SDK. Each successful trace can spend [audit credits](/docs/credits).

```python
import os
from getpass import getpass

os.environ["PROJECT_NAME"] = "verbox-demo"
if not os.getenv("VERBOX_KEY"):
    os.environ["VERBOX_KEY"] = getpass("Runtime key: ")

from verbox import guard, trace, new_trace_id, complete_trace
from verbox import ApprovalRequired, PolicyBlockedError

@guard(agent_id="ops", wait_seconds=60)
@trace(agent_id="ops")
def scale_cluster(replicas: int):
    return {"requested_replicas": replicas}

run_id = new_trace_id()
for count in (6, 21, 14):
    try:
        print(scale_cluster(count))
    except ApprovalRequired as exc:
        print("Still pending:", exc.approval_id)
    except PolicyBlockedError as exc:
        print("Blocked:", exc)
complete_trace(run_id)
```

```bash
python demo.py
```

## Check the results

Keep the [dashboard](/) open with **verbox-demo** selected. Open **Review queue** before the 60-second wait ends.

- **6 replicas** returns `{'requested_replicas': 6}` immediately after the check.
- **21 replicas** prints `Blocked: Cluster limit is 20`. A block takes priority over review.
- **14 replicas** waits for a decision. Approve it to see the returned count, or reject it to stop the call.

Open **Decisions** to inspect the run. If the timer expires, the script prints a ticket ID and exits without running that call. Your application can [resume the request](/docs/approvals#resume-a-saved-request) later. If the first call is blocked, check [project and tool names](/docs/troubleshooting#missing-tool-policy).
