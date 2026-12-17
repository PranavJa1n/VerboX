import argparse
from pathlib import Path
import sys
import yaml

from verbox.client.http_client import push_policies
from verbox.core.config import config

_DEFAULT_CONFIG = '''"""verboX project configuration."""

PROJECT_NAME = {project!r}
POLICY_FILES = ["./rules.yaml"]
'''

_DEFAULT_RULES = """rules: []
# Example rule:
#   - policy: max_automated_asg_scaling
#     tool: scale_asg_tool
#     field: new_capacity
#     operator: ">"
#     value: 10
#     action: block
#     message: "Automated Scaling exceeds 10 instances"
"""


def _cmd_init(project: str | None) -> int:
    verbox_dir = Path.cwd() / ".verbox"
    verbox_dir.mkdir(parents=True, exist_ok=True)
    cfg = verbox_dir / "config.py"
    rules = verbox_dir / "rules.yaml"
    proj_name = project or Path.cwd().name.lower()

    if not cfg.exists():
        cfg.write_text(_DEFAULT_CONFIG.format(project=proj_name), encoding="utf-8")
        print(f"Created {cfg}")
    else:
        print(f"Already exists: {cfg}")

    if not rules.exists():
        rules.write_text(_DEFAULT_RULES, encoding="utf-8")
        print(f"Created {rules}")
    else:
        print(f"Already exists: {rules}")
    return 0


def _cmd_push(project: str | None) -> int:
    if not config.policy_files:
        print("No policy files configured. Existing rules were left intact.", file=sys.stderr)
        return 1
    else:
        rules = []
        for path in config.policy_files:
            if not path.is_file():
                print(f"Error: policy file not found: {path}", file=sys.stderr)
                return 1
            data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
            file_rules = data.get("rules")
            if not isinstance(file_rules, list):
                print(f"Error: '{path}' must contain a top-level 'rules:' list.", file=sys.stderr)
                return 1
            rules.extend(file_rules)

    if not rules:
        print("Empty policy file. Existing rules were left intact.", file=sys.stderr)
        return 1
    res = push_policies(rules, project=project)
    print(
        f"Synced {res.get('count', len(rules))} rule(s) to project '{res.get('project', project or config.project_name)}'."
    )
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(prog="verbox", description="verboX CLI for policy management")
    sub = parser.add_subparsers(dest="command", required=True)

    p_init = sub.add_parser("init", help="Create .verbox/config.py and .verbox/rules.yaml")
    p_init.add_argument("--project", default=None, help="Project name")

    p_push = sub.add_parser("push", help="Upload rules from .verbox/config.py to verboX")
    p_push.add_argument("--project", default=None, help="Override project name")

    args = parser.parse_args()
    if args.command == "init":
        raise SystemExit(_cmd_init(args.project))
    if args.command == "push":
        raise SystemExit(_cmd_push(args.project))


if __name__ == "__main__":
    main()
