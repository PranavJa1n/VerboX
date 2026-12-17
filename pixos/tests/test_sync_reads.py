"""Exercise the checkout helper without contacting a VerboX service."""

from pathlib import Path
import sys
from unittest.mock import Mock

import pytest


@pytest.fixture
def helper(monkeypatch):
    monkeypatch.syspath_prepend(str(Path(__file__).resolve().parents[1]))
    import sync_reads

    monkeypatch.setattr(sync_reads.config, "project_name", "pixos")
    monkeypatch.setattr(sync_reads.config, "api_key", "test-runtime")
    monkeypatch.setenv("VERBOX_POLICY_KEY", "test-editor")
    monkeypatch.setattr(sync_reads, "fetch_rules", Mock(return_value=[]))
    monkeypatch.setattr(sync_reads, "push_policies", Mock())
    monkeypatch.setattr(sys, "argv", ["sync_reads.py", "--apply"])
    return sync_reads


def test_preview_does_not_publish(helper, monkeypatch):
    monkeypatch.setattr(sys, "argv", ["sync_reads.py"])
    helper.main()
    helper.push_policies.assert_not_called()


def test_adds_only_missing_reads_and_repeated_run_is_a_noop(helper):
    existing = [
        {"tool": "scale_asg_tool", "action": "block"},
        {"tool": "rollback_k8s_deployment_tool", "action": "block"},
        {"tool": "get_metrics_tool", "action": "block"},
    ]
    additions = helper.missing_reads(existing)
    assert {rule["tool"] for rule in additions} == {
        "get_pod_logs_tool", "ping_application_health_tool", "check_department_budget_tool"
    }
    assert all(rule["action"] == "allow" and rule["operator"] == "always" for rule in additions)
    merged = existing + additions
    helper.fetch_rules.side_effect = [existing, existing, merged, merged]
    helper.main()
    helper.main()
    helper.push_policies.assert_called_once_with(merged, api_key="test-editor", project="pixos")


def test_aborts_on_policy_changes(helper):
    helper.fetch_rules.side_effect = [[], [{"tool": "get_metrics_tool", "action": "block"}]]
    with pytest.raises(SystemExit, match="Policies changed"):
        helper.main()
    helper.push_policies.assert_not_called()


def test_rejects_runtime_key_for_writes(helper, monkeypatch):
    monkeypatch.setenv("VERBOX_POLICY_KEY", "test-runtime")
    with pytest.raises(SystemExit, match="Policy editor key"):
        helper.main()
    helper.push_policies.assert_not_called()


def test_refuses_a_different_project(helper, monkeypatch):
    monkeypatch.setattr(helper.config, "project_name", "other")
    with pytest.raises(SystemExit, match="PROJECT_NAME=pixos"):
        helper.main()
    helper.fetch_rules.assert_not_called()
    helper.push_policies.assert_not_called()
