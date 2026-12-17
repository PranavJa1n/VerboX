"""Preview Pixos read permissions. Use --apply with a Policy editor key to publish."""

import argparse
from getpass import getpass
import os
from pathlib import Path
import sys

import requests
import yaml
from verbox import config, push_policies


READ_TOOLS = {
    "get_metrics_tool",
    "get_pod_logs_tool",
    "ping_application_health_tool",
    "check_department_budget_tool",
}


def missing_reads(active):
    rules_file = Path(__file__).resolve().parent / ".verbox" / "scaling.yaml"
    local = yaml.safe_load(rules_file.read_text(encoding="utf-8"))["rules"]
    reads = [r for r in local if r["tool"] in READ_TOOLS]
    if (
        len(reads) != len(READ_TOOLS)
        or {r["tool"] for r in reads} != READ_TOOLS
        or any(r["action"] != "allow" or r["operator"] != "always" for r in reads)
    ):
        raise SystemExit("Check the four Pixos read policies in scaling.yaml.")
    # Leave any existing policy for a tool intact, including custom restrictions.
    configured = {r["tool"] for r in active}
    return [r for r in reads if r["tool"] not in configured]


def fetch_rules():
    response = requests.get(
        f"{config.backend_base_url}/projects/pixos/rules",
        headers={"X-API-Key": config.api_key.strip()},
        timeout=45,
        allow_redirects=False,
    )
    if response.status_code != 200:
        raise SystemExit(f"Could not read Pixos rules (HTTP {response.status_code}). Check VERBOX_KEY.")
    return response.json()["rules"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Publish the reviewed additions to pixos")
    args = parser.parse_args()
    if config.project_name != "pixos" or not config.api_key.strip():
        raise SystemExit("Set PROJECT_NAME=pixos and VERBOX_KEY for the target account.")
    active = fetch_rules()
    extra = missing_reads(active)
    print(f"Keeping {len(active)} existing rules on pixos.")
    if not extra:
        print("All four read tools already have policies. Nothing to publish.")
        return
    for rule in extra:
        print(f"  + allow {rule['tool']}")
    if not args.apply:
        print("Preview only. Use --apply to publish.")
        return

    key = os.getenv("VERBOX_POLICY_KEY", "").strip()
    if not key and sys.stdin.isatty():
        key = getpass("Policy editor key for the same account as VERBOX_KEY: ").strip()
    if not key or key == config.api_key.strip():
        raise SystemExit("Use the separate Policy editor key from Dashboard > API keys.")
    # The API replaces the full list. Re-read after the interactive prompt.
    if fetch_rules() != active:
        raise SystemExit("Policies changed during preview. Review the latest rules and try again.")
    merged = active + extra
    push_policies(merged, api_key=key, project="pixos")
    if fetch_rules() != merged:
        raise SystemExit("Could not verify the published rules. Check the target account before retrying.")
    print(f"Verified {len(merged)} Pixos rules. Existing policies were preserved.")


if __name__ == "__main__":
    try:
        main()
    except requests.RequestException as error:
        if error.response is not None:
            raise SystemExit(f"VerboX returned HTTP {error.response.status_code}. Check the Policy editor key.")
        raise SystemExit("VerboX could not be reached. Run the preview to check current policies.")
