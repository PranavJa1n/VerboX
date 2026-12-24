# Troubleshooting

Start with the exact error, then check the Python environment, project name and key role. Keep secrets out of logs and support requests.

## Missing tool policy

**PolicyBlockedError** with “Push a policy for this tool and project first.” means the project has no rule for the guarded function. It can happen to any project, including read-only tools.

1. Check which project and interpreter the agent uses. Run this from the agent’s working directory.
2. Match the YAML `tool` to the decorated Python function name. Confirm the policy publisher and runtime use the same account and backend.
3. Add the missing rule to the complete ruleset. Review existing blocks, then [publish the rules](/docs/cli#verbox-push) with the Policy editor key.

```bash
python -c "import sys, verbox; print(sys.executable, verbox.config.project_name)"
```

If the error says “No allow rule matched this call”, check the arguments against the tool’s [allow rules](/docs/policies#decision-order).

## Unexpected keyword argument

If you see `TypeError: guard() got an unexpected keyword argument 'cacheable'`, check the SDK loaded by the running interpreter. Older versions may lack this option.

```bash
python -m pip show verbox
python -c "import verbox; print(verbox.__file__)"
python -m pip install --upgrade "verbox>=0.4.0"
```

Restart the worker or notebook after updating. For an editable checkout, update the source and run `python -m pip install -e ./sdk` from the repository root.

## Missing or invalid key

“Missing VerboX API key” means the agent could not resolve a Runtime key. “Missing VERBOX_POLICY_KEY” refers to the separate publishing credential. A 401 or 403 can also mean a key has been rotated or the role is wrong. Check [API keys](/docs/api-keys) and restart after changes.

## No valid decision

“No valid VerboX decision” can indicate a timeout, an invalid credential or an unreachable API. Check `VERBOX_BACKEND_URL` and the service’s availability. For a slow cold start, set `VERBOX_TIMEOUT_SECONDS=15` before starting Python. The guard keeps the tool blocked without a valid response.

## Approval still pending

Check **Review queue** in the same account and project. After the SDK wait ends, an approval alone cannot restart your process. [Resume the saved request](/docs/approvals#resume-a-saved-request) using the original arguments and ticket before it expires.

## Missing traces

Make sure the tool returned successfully and `@trace` ran. Check the project filter, JSON serialization, ingestion logs and [credit balance](/billing). A 402 response indicates insufficient credits.
