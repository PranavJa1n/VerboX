# Command line

Installing the Python SDK adds the `verbox` command to your environment. Use it to prepare and publish a project.

## verbox init

Run this inside your project directory. The CLI creates missing files and preserves existing ones. Without `--project` it uses the lowercase directory name.

```bash
verbox init --project verbox-demo
```

Edit `.verbox/rules.yaml` before pushing. The generated `rules: []` is an empty starting point.

## Configure policy files

The SDK searches the working directory and its parents for `.verbox/config.py`. Use literal values. The loader reads settings without running the Python file.

```python
PROJECT_NAME = "verbox-demo"
POLICY_FILES = ["./rules.yaml", "./reads.yaml"]
```

For each relative path, the SDK looks in `.verbox` first and then in the project root. Make sure every listed file exists and contains a top-level `rules` list.

## verbox push

Set `VERBOX_POLICY_KEY` in a trusted environment. Confirm the target project and review the complete set of rules before running this command.

```bash
verbox push --project verbox-demo
```

> Publishing replaces the project’s rules. Include existing blocks and reviews when adding a new tool.

The CLI combines the configured lists. It stops on a missing file or an empty combined list. A successful push prints the rule count and project. The explicit `--project` option overrides the [configured project](/docs/api-keys#choose-a-project).

## Local backend

If you run your own API, set the same URL for the publisher and agent before either imports the SDK. The URL must include `/api/v1`.

```bash
export VERBOX_BACKEND_URL=http://127.0.0.1:8000/api/v1
```

Leave this variable unset for the hosted API. Use separate development credentials with a local server.
