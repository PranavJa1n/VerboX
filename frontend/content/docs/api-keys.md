# API keys

Use a Runtime key to run agents and a Policy editor key to publish their rules. Separating these roles keeps agents from rewriting their own limits.

## Generate keys

Open **API keys** in the [dashboard](/). Select a role and choose **Generate key**. Save the secret immediately. After you close the dialog, VerboX shows only a prefix.

- **Runtime** can evaluate tool calls, check approval status, send traces and use audit credits. Set `VERBOX_KEY` in the agent process.
- **Policy editor** can replace project rules. Set `VERBOX_POLICY_KEY` only in a trusted release job or publishing shell.

## Configure the agent

Set variables before importing `verbox`. For local development, put the following in an untracked `.env` file and replace the placeholder. Keep the editor key in a separate environment.

```bash
PROJECT_NAME=verbox-demo
VERBOX_KEY=replace_with_your_runtime_key
```

The SDK looks for a `.env` file from the working directory upward. Existing environment variables take precedence. Never put keys in frontend code, prompts, shared notebooks, or trace payloads.

## Choose a project

A rule belongs to an account and project. Use keys from the same account, and make sure the project you publish to matches the agent’s project. The `agent_id` labels the caller and does not select a project.

The SDK checks the explicit `project` argument, then `PROJECT_NAME`, `VERBOX_PROJECT`, and finally `PROJECT_NAME` in `.verbox/config.py`. It falls back to `default`.

## Rotate a key

Choose the affected role and click **Rotate key**. The previous secret stops working immediately. Update the secret in every affected deployment and restart the processes that read it. Test with a harmless call in a project with a known policy.
