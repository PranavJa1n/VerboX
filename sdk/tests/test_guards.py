import asyncio
from unittest.mock import Mock

import pytest
import requests

from verbox import ApprovalRequired, PolicyBlockedError, guard, trace, use_approval
from verbox.client import http_client
from verbox.guardrail import decorator


@pytest.mark.parametrize("response", [401, 402, 403, 429, 503, 200])
def test_invalid_response_never_calls_tool(monkeypatch, response):
    fake = Mock(status_code=response)
    fake.json.return_value = {"action": "unexpected"}
    monkeypatch.setattr(requests, "post", Mock(return_value=fake))

    @guard("ops", api_key="test")
    def mutate():
        pytest.fail("Tool ran without authorization")

    with pytest.raises(PolicyBlockedError):
        mutate()
    monkeypatch.setattr(requests, "post", Mock(side_effect=requests.Timeout()))
    with pytest.raises(PolicyBlockedError):
        mutate()
    assert http_client.check_evaluation("ops", "test", {}, api_key="")["action"] == "block"


def test_approval_and_bound_arguments(monkeypatch):
    def authorize(agent, tool, arguments, *args, approval_id=None, **kwargs):
        assert arguments == {"count": 9, "region": "india"}
        if approval_id == "ticket":
            return {"action": "allow"}
        return {"action": "block", "approval_id": "ticket", "reason": "Ask someone"}

    monkeypatch.setattr(decorator, "check_evaluation", authorize)
    calls = []

    @guard("ops")
    def scale(count, region="india"):
        calls.append(count)

    with pytest.raises(ApprovalRequired) as exc:
        scale(9)
    assert not calls
    with use_approval(exc.value.approval_id):
        scale(count=9)
    assert calls == [9]
    with pytest.raises(ApprovalRequired):
        scale(9)


def test_wait_and_async_trace(monkeypatch):
    monkeypatch.setattr(decorator, "approval_status", lambda *_: "approved")
    mock = Mock(side_effect=[{"action": "block", "approval_id": "abc"}, {"action": "allow"}])
    monkeypatch.setattr(decorator, "check_evaluation", mock)
    send = Mock()
    monkeypatch.setattr("verbox.tracing.decorator.send_trace", send)

    @guard("ops", wait_seconds=5)
    @trace("ops")
    async def tool(count):
        return count * 2

    assert asyncio.run(tool(3)) == 6
    assert mock.call_args.kwargs["approval_id"] == "abc"
    assert send.call_args.args[0]["gen_ai.tool.call.result"] == 6
