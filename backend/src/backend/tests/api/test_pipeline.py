"""Isolated MongoDB integration suite. No production database, live LLM or external Redis."""

import asyncio
import hmac
import json
import os
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import fakeredis
import pytest
from fastapi.testclient import TestClient
from pymongo import MongoClient

from backend.api.routes import auth, traces, evaluate
from backend.auth.security import hash_api_key
from backend.judge.schema import Verdict, Flag
from backend.main import app

BASE = "/api/v1"


def test_comparison_model_loads_only_for_distinct_claims():
    engine = traces.AgnosticContradictionEngine()
    claims = ["The server is running.", "The server is offline."]
    assert engine.candidates([claims[0], claims[0]]) == []
    assert engine.stage1 is None
    assert engine.candidates(claims) == [tuple(claims)]


@pytest.fixture(scope="module")
def client():
    uri, name = os.environ["MONGO_URI"], os.environ["MONGODB_DB_NAME"]
    assert uri.startswith("mongodb://127.0.0.1:") and name.startswith("test_verbox_")
    with MongoClient(uri, serverSelectionTimeoutMS=2500) as db:
        codes = {}

        async def capture(to, username, code):
            codes[to] = code
            return True

        with pytest.MonkeyPatch.context() as patch, TestClient(app) as c:
            patch.setattr(auth, "send_signup_code", capture)
            c.db, c.codes = db[name], codes
            yield c
        db.drop_database(name)


def register(client, name):
    body = {"username": name, "email": name + "@example.org", "password": "test-password-123"}
    assert client.post(BASE + "/auth/signup", json=body).status_code == 422  # Terms not accepted.
    assert client.post(BASE + "/auth/signup", json={**body, "terms": False}).status_code == 422
    r = client.post(BASE + "/auth/signup", json={**body, "terms": True})
    assert r.status_code == 202 and "access_token" not in r.json()
    proof = {"token": r.json()["verify_token"], "code": client.codes[body["email"]]}
    r = client.post(BASE + "/auth/signup/verify", json=proof)
    assert r.status_code == 201 and r.json()["user"]["credits"] == 50
    return {"Authorization": "Bearer " + r.json()["access_token"]}


def generate(client, session, kind="api"):
    result = client.post(BASE + "/auth/" + kind + "-key", headers=session)
    assert result.status_code == 200
    return {"X-API-Key": result.json()["api_key"]}


def test_runtime_key_migration(client, monkeypatch):
    session = register(client, "migrating")
    old = generate(client, session)
    raw = old["X-API-Key"]
    route = BASE + "/projects/ops/rules"
    prior_digest = hmac.digest(b"test-previous-pepper", raw.encode(), "sha256").hex()
    account = {"username": "migrating"}
    client.db.users.update_one(account, {"$set": {"api_key_hash": prior_digest}})
    monkeypatch.setenv("PREVIOUS_API_KEY_PEPPER", "test-previous-pepper")
    monkeypatch.setenv("KEY_MIGRATION_UNTIL", str(int(time.time()) - 1))
    assert client.get(route, headers=old).status_code == 401
    monkeypatch.setenv("KEY_MIGRATION_UNTIL", str(int(time.time()) + 600))
    assert client.get(route, headers=old).status_code == 200
    assert client.db.users.find_one(account)["api_key_hash"] == hash_api_key(raw)
    monkeypatch.delenv("KEY_MIGRATION_UNTIL")
    assert client.get(route, headers=old).status_code == 200
    generate(client, session)
    monkeypatch.setenv("KEY_MIGRATION_UNTIL", str(int(time.time()) + 600))
    assert client.get(route, headers=old).status_code == 401


def test_auth_and_credit_requests(client, monkeypatch):
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get(BASE + "/billing").status_code == 401
    bad = client.post(BASE + "/auth/signup", json={"username": "  ", "password": "short"})
    assert bad.status_code == 422 and "short" not in bad.text
    user = register(client, "buyer")
    admin = register(client, "operator")
    duplicate = client.post(
        BASE + "/auth/signup",
        json={
            "username": "BUYER",
            "password": "test-password-123",
            "email": "another@example.org",
            "terms": True,
        },
    )
    assert duplicate.status_code == 409
    monkeypatch.setenv(
        "VERBOX_ADMIN_USER_IDS", str(client.db.users.find_one({"username": "operator"})["_id"])
    )
    base = BASE + "/billing"
    assert client.get(base + "/admin", headers=user).status_code == 403
    for invalid in [
        {"amount": -1},
        {"amount": True},
        {"amount": 3, "username": "operator"},
        {"amount": 10, "kind": "student", "note": "  "},
    ]:
        assert client.post(base + "/requests", headers=user, json=invalid).status_code == 422
    request = client.post(base + "/requests", headers=user, json={"amount": 120})
    assert request.status_code == 201
    assert client.post(base + "/requests", headers=user, json={"amount": 20}).status_code == 409
    inbox = client.get(base + "/admin", headers=admin).json()["items"]
    assert inbox[0]["email"] == "buyer@example.org"
    path = base + "/admin/" + request.json()["id"]
    body = {"amount": 95, "status": "granted"}
    assert client.post(path, headers=user, json=body).status_code == 403
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda _: client.post(path, headers=admin, json=body).status_code, range(2)))
    assert sorted(results) == [200, 409]
    account = client.get(base, headers=user).json()
    assert account["credits"] == 145 and len(account["credit_history"]) == 1
    assert "password_hash" not in account and "credit_request" not in account
    student = client.post(
        base + "/requests",
        headers=user,
        json={
            "kind": "student",
            "amount": 10,
            "note": "Class project",
        },
    ).json()
    declined = client.post(
        base + "/admin/" + student["id"],
        headers=admin,
        json={"amount": 0, "status": "declined", "note": "Please confirm enrollment"},
    )
    assert declined.status_code == 200 and client.get(base, headers=user).json()["credits"] == 145


def test_approval_binding_rotation_and_replay(client):
    user, other = register(client, "owner"), register(client, "stranger")
    old = generate(client, user)
    key = generate(client, user)
    write = generate(client, user, "policy")
    rule = {
        "policy": "scale",
        "tool": "scale",
        "operator": ">",
        "field": "count",
        "value": 4,
        "action": "review",
        "message": "Needs a reviewer",
    }
    hard = {**rule, "action": "block", "value": 20}
    url = BASE + "/projects/ops/rules"
    assert client.put(url, headers=key, json={"rules": []}).status_code == 403
    assert client.put(url, headers=write, json={"rules": [rule, hard]}).status_code == 200
    action = {"agent_id": "ops", "tool_name": "scale", "arguments": {"count": 9}, "project": "ops"}

    def evaluate_action(**changes):
        return client.post(BASE + "/evaluate/", headers=key, json={**action, **changes}).json()

    assert client.post(BASE + "/evaluate/", headers=old, json=action).status_code == 401
    assert evaluate_action(arguments={"count": 21})["approval_id"] is None
    assert evaluate_action(arguments={"count": "wrong"})["action"] == "block"
    call = evaluate_action()
    assert call["action"] == "block"
    approval = call["approval_id"]
    endpoint = BASE + "/approvals/" + approval
    accept = {"decision": "approved"}
    assert client.get(BASE + "/approvals", headers=other).json()["pending"] == 0
    assert client.post(endpoint, headers=other, json=accept).status_code == 409
    assert evaluate_action(approval_id=approval)["action"] == "block"
    assert client.post(endpoint, headers=user, json=accept).status_code == 200
    assert client.post(endpoint, headers=user, json=accept).status_code == 409
    assert evaluate_action(approval_id=approval, arguments={"count": 10})["action"] == "block"
    assert evaluate_action(approval_id=approval, agent_id="different")["action"] == "block"
    assert evaluate_action(approval_id=approval, project="other")["action"] == "block"
    with ThreadPoolExecutor(2) as pool:
        actions = list(pool.map(lambda _: evaluate_action(approval_id=approval)["action"], range(2)))
    assert sorted(actions) == ["allow", "block"]
    reject = evaluate_action()["approval_id"]
    client.post(BASE + "/approvals/" + reject, headers=user, json={"decision": "rejected"})
    assert evaluate_action(approval_id=reject)["action"] == "block"
    expired = evaluate_action()["approval_id"]
    client.db.approvals.update_one({"id": expired}, {"$set": {"expires_at": datetime(2020, 1, 1)}})
    assert client.post(BASE + "/approvals/" + expired, headers=user, json=accept).status_code == 409
    assert client.get(BASE + "/billing", headers=user).json()["credits"] == 50


def test_trace_feedback_and_cache(client, monkeypatch):
    user = register(client, "reviewer")
    other = register(client, "observer")
    key = generate(client, user)
    assert (
        client.post(
            BASE + "/evaluate/", headers=key, json={"project": "a", "tool_name": "read", "agent_id": "agent"}
        ).json()["action"]
        == "block"
    )
    assert (
        client.put(
            BASE + "/projects/a/rules",
            headers=user,
            json={
                "rules": [
                    {
                        "policy": "read",
                        "tool": "read",
                        "operator": "always",
                        "action": "allow",
                        "message": "OK",
                    }
                ]
            },
        ).status_code
        == 200
    )
    cache = fakeredis.FakeRedis(decode_responses=True)
    for route in (traces, evaluate):
        monkeypatch.setattr(route.dedup_cache.client, "conn", cache)
    seen = []

    def audit(step):
        seen.append(step["reviews"])
        return Verdict(
            verdict_id=uuid4().hex,
            trace_id="same",
            span_id=step["span_id"],
            flags=[Flag(type="risky", severity=0.8, reason="Double check")],
            judge_model="test",
            prompt_version="v2",
            evaluated_at=datetime.now(timezone.utc),
        )

    monkeypatch.setattr(traces, "evaluate", audit)
    at = datetime.now(timezone.utc).isoformat()
    intent = {"project": "a", "tool_name": "read", "arguments": {}, "agent_id": "agent", "cacheable": True}
    span = {
        "project": "a",
        "trace_id": "same",
        "span_id": "one",
        "start_time": at,
        "end_time": at,
        "agent_id": "agent",
        "tool_name": "read",
        "tool_result": "ready",
        "cacheable": True,
    }

    def ingest(**changes):
        return client.post(BASE + "/traces/", headers=key, json={**span, **changes})

    assert client.post(BASE + "/evaluate/", headers=key, json=intent).json()["action"] == "allow"
    assert ingest().status_code == 202 and ingest().json()["status"] == "duplicate"
    assert client.post(BASE + "/evaluate/", headers=key, json=intent).json()["action"] == "cache_hit"
    assert client.get(BASE + "/billing", headers=user).json()["credits"] == 49
    stats = client.get(BASE + "/metrics/stats", headers=user).json()
    assert stats["blocks"] == 1 and stats["saved"] == 1 and stats["pending"] == 1
    feed = BASE + "/feedback/review"
    item = client.get(feed, headers=user).json()["items"][0]
    assert item["span_context"]["result"] == "ready"
    assert client.get(feed + "?project=b", headers=user).json()["count"] == 0
    path = BASE + "/feedback/label"
    body = {"verdict_id": item["verdict_id"], "reviewer": "fake", "reviewer_verdict": "disagree"}
    assert client.post(path, headers=user, json=body).status_code == 422
    body["correction_note"] = "Read only"
    assert client.post(path, headers=other, json=body).status_code == 404
    assert client.post(path, headers=user, json=body).json()["reviewer"] == "reviewer"
    assert client.post(path, headers=user, json=body).status_code == 409
    assert client.get(feed, headers=user).json()["count"] == 0
    assert client.get(feed + "?state=reviewed", headers=user).json()["count"] == 1
    assert client.get(BASE + "/feedback/metrics", headers=user).json()["disagree"] == 1
    ingest(span_id="two")
    assert seen[-1][0]["correction_note"] == "Read only"
    ingest(project="b")
    assert seen[-1] == []
    monkeypatch.setattr(traces, "evaluate", lambda _: 1 / 0)
    ingest(span_id="fail")
    assert client.get(BASE + "/billing", headers=user).json()["credits"] == 47
    client.db.users.update_one({"username": "reviewer"}, {"$set": {"credits": 0}})
    assert ingest(span_id="empty").status_code == 402
    assert (
        client.post(BASE + "/evaluate/", headers=key, json={**intent, "cacheable": False}).json()["action"]
        == "allow"
    )


def test_comparisons_and_balance_race(client, monkeypatch):
    user = register(client, "check")
    key = generate(client, user)
    at = datetime.now(timezone.utc)
    for project in ("first", "second"):
        client.db.traces.insert_one(
            {
                "username": "check",
                "project": project,
                "trace_id": "shared",
                "span_id": "s",
                "reasoning_snippet": project,
                "start_time": at,
            }
        )

    def candidates(claims):
        assert claims == ["first"]
        return [("a", "b")] * 15

    monkeypatch.setattr(traces.contradiction_engine, "candidates", candidates)
    monkeypatch.setattr(traces.contradiction_engine, "check_pairs", lambda pairs: [])
    url = BASE + "/traces/shared/complete?project=first"
    result = client.post(url, headers=key)
    assert result.json()["credits"] == 8 and result.json()["limited"]
    assert client.post(url, headers=key).json()["credits"] == 0
    assert client.get(BASE + "/billing", headers=user).json()["credits"] == 42
    from backend.billing import reserve, settle
    from fastapi import HTTPException

    async def race():
        calls = [reserve("check", 30, "test", "x") for _ in range(2)]
        results = await asyncio.gather(*calls, return_exceptions=True)
        assert len([r for r in results if isinstance(r, HTTPException) and r.status_code == 402]) == 1
        ticket = next(r for r in results if isinstance(r, str))
        await asyncio.gather(*(settle("check", ticket, refund=True) for _ in range(2)))

    client.portal.call(race)
    assert client.get(BASE + "/billing", headers=user).json()["credits"] == 42


def test_logout_revokes_bearer_token(client):
    session = register(client, "logout")
    assert client.get(BASE + "/auth/me", headers=session).status_code == 200
    assert client.post(BASE + "/auth/logout", headers=session).status_code == 200
    assert client.get(BASE + "/auth/me", headers=session).status_code == 401


def test_portal_activity_is_bounded_and_account_scoped(client, monkeypatch):
    from datetime import timedelta
    from backend.api.routes import auth

    session = register(client, "visitor")
    path = BASE + "/auth/activity"
    start = datetime.now(timezone.utc)
    assert client.post(path, json={"phase": "start"}).status_code == 401
    for injected in [{"username": "operator"}, {"seconds": 9000}, {"phase": "other"}]:
        response = client.post(path, headers=session, json={"phase": "start", **injected})
        assert response.status_code == 422

    def send(phase, seconds):
        monkeypatch.setattr(auth, "now", lambda: start + timedelta(seconds=seconds))
        assert client.post(path, headers=session, json={"phase": phase}).status_code == 200

    send("start", 0)
    send("pulse", 20)
    send("pulse", 20)  # a second tab cannot count the same interval twice
    send("pulse", 18)  # an out-of-order signal cannot rewind the clock
    send("stop", 31)
    send("start", 46)
    send("pulse", 180)  # suspended tab
    send("stop", 185)
    account = client.db.users.find_one({"username": "visitor"})
    assert account["portal_active_ms"] == 36_000
    assert "portal_clock_at" not in account and account["credits"] == 50


def test_admin_directory(client, monkeypatch):
    from backend.billing import reserve, settle

    admin = register(client, "directoryadmin")
    person = register(client, "norequest")
    uid = client.db.users.find_one({"username": "directoryadmin"})["_id"]
    monkeypatch.setenv("VERBOX_ADMIN_USER_IDS", str(uid))
    path = BASE + "/billing/admin/users"
    assert client.post(path, json={}).status_code == 401
    assert client.post(path, headers=generate(client, person), json={}).status_code == 401
    assert client.post(path, headers=person, json={}).status_code == 403
    for body in ({"offset": -1}, {"sort": "password_hash"}, {"search": {"$ne": ""}}):
        assert client.post(path, headers=admin, json=body).status_code == 422

    async def charge():
        paid = await reserve("norequest", 4, "comparison", "one")
        await settle("norequest", paid)
        refunded = await reserve("norequest", 7, "audit", "two")
        await settle("norequest", refunded, refund=True)
        return await reserve("norequest", 3, "comparison", "three")

    outstanding = client.portal.call(charge)
    client.db.users.insert_many(
        [{"username": f"sample{i:02}", "email": f"s{i}@sample.test"} for i in range(27)]
    )
    assert client.post(BASE + "/billing/requests", headers=admin, json={"amount": 5}).status_code == 201

    def directory(**kwargs):
        res = client.post(path, headers=admin, json=kwargs)
        assert res.status_code == 200
        return res.json()

    data = directory(search="NOREQUEST@example")
    assert data["total"] == 1 and data["summary"]["users"] == client.db.users.count_documents({})
    assert data["summary"]["pending"] >= 1 and data["summary"]["spent"] >= 4
    item = data["items"][0]
    assert set(item) == {
        "user_id",
        "role",
        "admin_version",
        "is_self",
        "username",
        "email",
        "credits",
        "spent",
        "pending",
        "active_ms",
        "last_active_at",
        "created_at",
    }
    assert item["spent"] == 4 and item["credits"] == 43 and not item["pending"]
    assert item["active_ms"] is None and item["last_active_at"] is None
    client.portal.call(settle, "norequest", outstanding)
    assert directory(search="norequest")["items"][0]["spent"] == 7
    assert directory(search=".*")["total"] == 0
    one = directory(search="sample", sort="spent")
    two = directory(search="sample", sort="spent", offset=25)
    assert one["total"] == 27 and len(one["items"]) == 25 and len(two["items"]) == 2
    assert two["items"][0]["username"] == "sample25" and two["items"][0]["credits"] is None
    assert one["summary"] == two["summary"]


def test_admin_roles_on_existing_sessions(client, monkeypatch):
    owner = register(client, "roleowner")
    delegate = register(client, "delegate")
    member = register(client, "teammate")

    def uid(name):
        return str(client.db.users.find_one({"username": name})["_id"])

    root_id, delegate_id, member_id = map(uid, ("roleowner", "delegate", "teammate"))
    monkeypatch.setenv("VERBOX_ADMIN_USER_IDS", root_id)
    roles = BASE + "/auth/admin-role"
    inbox = BASE + "/billing/admin"
    directory = inbox + "/users"
    password = "test-password-123"

    def change(actor, target, role="admin", version=0, **kwargs):
        body = {"user_id": target, "role": role, "version": version, "password": password, **kwargs}
        return client.post(roles, headers=actor, json=body)

    def is_admin(actor):
        return client.get(BASE + "/auth/me", headers=actor).json()["is_admin"]

    assert is_admin(owner) and not is_admin(delegate)
    assert change({}, delegate_id).status_code == 401
    assert change(generate(client, owner), delegate_id).status_code == 401
    assert change(delegate, delegate_id).status_code == 403
    assert change(owner, delegate_id, password="wrong").status_code == 403
    assert change(owner, delegate_id, role="owner").status_code == 422
    assert change(owner, delegate_id, actor_id=delegate_id).status_code == 422
    assert change(owner, "not-an-id").status_code == 422
    assert change(owner, "0" * 24).status_code == 409
    assert not is_admin(delegate)

    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda _: change(owner, delegate_id).status_code, range(2)))
    assert sorted(results) == [200, 409]
    assert is_admin(delegate)
    admins = client.post(directory, headers=delegate, json={"admins_only": True}).json()
    assert admins["total"] == 2
    rows = {item["username"]: item for item in admins["items"]}
    assert rows["roleowner"]["role"] == "configured_admin" and not rows["roleowner"]["is_self"]
    assert rows["delegate"]["role"] == "admin" and rows["delegate"]["is_self"]
    assert rows["delegate"]["user_id"] == delegate_id and rows["delegate"]["admin_version"] == 1
    assert change(delegate, root_id, "member").status_code == 403
    assert change(delegate, delegate_id, "member", 1).status_code == 403

    request = client.post(BASE + "/billing/requests", headers=member, json={"amount": 7}).json()
    assert client.get(inbox, headers=delegate).status_code == 200
    path = inbox + "/" + request["id"]
    grant = {"amount": 7, "status": "granted"}
    assert client.post(path, headers=delegate, json=grant).json()["decided_by"] == "delegate"
    assert client.get(BASE + "/billing", headers=member).json()["credits"] == 57
    assert change(delegate, member_id).status_code == 200 and is_admin(member)
    assert change(member, delegate_id, "member", 1).status_code == 200
    assert not is_admin(delegate)
    assert client.post(directory, headers=delegate, json={}).status_code == 403
    assert client.get(inbox, headers=delegate).status_code == 403
    assert client.post(path, headers=delegate, json=grant).status_code == 403
    assert change(delegate, member_id, "member", 1).status_code == 403
    assert change(owner, delegate_id, version=0).status_code == 409
    history = client.db.users.find_one({"username": "delegate"})["admin_history"]
    assert [(e["actor_id"], e["role"], e["version"]) for e in history] == [
        (root_id, "admin", 1),
        (member_id, "member", 2),
    ]
    assert all(e["at"] and "password" not in e for e in history)
    monkeypatch.setenv("VERBOX_ADMIN_USER_IDS", "")
    assert not is_admin(owner) and not is_admin(member)


def test_project_recency_uses_incoming_requests_not_creation_or_policy_changes(client, monkeypatch):
    from datetime import timedelta

    user = register(client, "project-picker")
    key = generate(client, user)
    url = BASE + "/projects/"

    def listing():
        result = client.get(url, headers=user)
        assert result.status_code == 200
        return result.json()

    assert listing() == {"items": [], "recent_project": None}
    assert client.post(url, headers=user, json={"name": "first"}).status_code == 201
    assert client.post(url, headers=user, json={"name": "unused"}).status_code == 201
    assert listing()["items"][0]["name"] == "unused"
    assert listing()["recent_project"] is None
    scope = {"username": "project-picker"}
    at = datetime.now(timezone.utc)
    client.db.traces.insert_one({**scope, "project": "legacy", "end_time": at - timedelta(hours=4)})
    client.db.verdicts.insert_one({**scope, "project": "first", "evaluated_at": at - timedelta(hours=3)})
    assert listing()["recent_project"] == "first"
    client.db.approvals.insert_one({**scope, "project": "legacy", "created_at": at - timedelta(hours=2)})
    client.db.traces.insert_one({"username": "someone-else", "project": "private", "end_time": at})
    assert listing()["recent_project"] == "legacy"
    client.db.traces.insert_one({**scope, "project": "legacy", "end_time": at + timedelta(days=1)})

    # An allowed guard check does not produce a verdict or require a trace.
    rule = {"policy": "read", "tool": "read", "operator": "always", "action": "allow", "message": "OK"}
    assert client.put(url + "first/rules", headers=user, json={"rules": [rule]}).status_code == 200
    intent = {"project": "first", "agent_id": "monitor", "tool_name": "read"}
    assert client.post(BASE + "/evaluate/", headers=key, json=intent).json()["action"] == "allow"
    assert client.put(url + "unused/rules", headers=user, json={"rules": [rule]}).status_code == 200
    assert client.post(url, headers=user, json={"name": "newest"}).status_code == 201
    result = listing()
    assert result["recent_project"] == result["items"][0]["name"] == "first"
    assert {p["name"] for p in result["items"]} == {"legacy", "first", "unused", "newest"}

    assert (
        client.post(
            BASE + "/evaluate/", headers=key, json={**intent, "project": "unused", "tool_name": "other"}
        ).json()["action"]
        == "block"
    )
    assert listing()["recent_project"] == "unused"

    async def audit(*args):
        pass

    monkeypatch.setattr(traces, "audit_span", audit)
    span = {
        **intent,
        "trace_id": "run",
        "span_id": "one",
        "start_time": at.isoformat(),
        "end_time": at.isoformat(),
        "tool_result": "ok",
    }
    assert client.post(BASE + "/traces/", headers=key, json=span).status_code == 202
    assert listing()["recent_project"] == "first"


def test_trace_timing_and_identity(client):
    from datetime import timedelta

    headers = register(client, "timeline")
    scope = {"username": "timeline", "trace_id": "shared"}
    at = datetime(2026, 1, 1, 0, 0, 0, 763000, tzinfo=timezone.utc)

    def add(project, span, agent, start, **other):
        client.db.traces.insert_one(
            {
                **scope,
                "project": project,
                "span_id": span,
                "agent_id": agent,
                "gen_ai.tool.name": "fetch_" + span,
                "start_time": at + timedelta(milliseconds=start),
                "end_time": at + timedelta(milliseconds=start + 500),
                **other,
            }
        )

    add("one", "a", "alpha", 0)
    add("one", "b", "beta", 200)
    add("one", "c", "gamma", 300, parent_span_id="a")
    add("two", "a", "other", 600)
    add("one", "private", "private", 1000, username="stranger")
    for project, span, flags in [
        ("one", "a", []),
        ("one", "c", [{"type": "risky", "severity": 0.9, "reason": "Error"}]),
        ("two", "a", [{"type": "other"}]),
    ]:
        client.db.verdicts.insert_one(
            {
                **scope,
                "project": project,
                "span_id": span,
                "flags": flags,
                "verdict_id": project + span,
                "verdict_type": "step",
                "evaluated_at": at,
            }
        )

    def topology(**params):
        response = client.get(BASE + "/metrics/topology", headers=headers, params=params)
        assert response.status_code == 200
        return response.json()

    data = topology(project="all")
    assert [x["project"] for x in data["recent"]] == ["two", "one"]
    assert data["active_project"] == "two" and data["recent"][0]["tool"] == "fetch_a"
    data = topology(project="all", trace_project="one", trace_id="shared")
    assert [s["audit"] for s in data["steps"]] == ["clean", "unassessed", "flagged"]
    assert data["edges"] == [{"from": "alpha", "to": "gamma", "tool": "fetch_c"}]
    assert data["steps"][0]["start_time"] == "2026-01-01T00:00:00.763+00:00"
    assert data["steps"][0]["end_time"] == "2026-01-01T00:00:01.263+00:00"
    assert data["steps"][2]["flags"][0]["reason"] == "Error"
    assert topology(project="one", trace_id="missing")["active_trace_id"] is None
    feed = client.get(BASE + "/metrics/verdicts?project=one", headers=headers).json()["items"]
    assert {v["spanId"] for v in feed} == {"a", "c"}
    assert all(v["project"] == "one" and v["evaluatedAt"] for v in feed)

    for i in range(21):
        add("one", "v", "worker", 1000 + i, trace_id=str(i))
    older = topology(project="one", trace_project="two", trace_id="shared")
    assert "shared" not in older["traces"]
    assert older["active_project"] == "one" and len(older["steps"]) == 3


def test_password_reset_by_email_and_admin_link(client, monkeypatch):
    from backend.api.routes import password_reset

    sent = []

    async def capture(to, username, link):
        sent.append((to, username, link.split("#token=")[1]))

    monkeypatch.setattr(password_reset, "send_reset_email", capture)
    forgot, reset, login = (BASE + "/auth/" + p for p in ("forgot-password", "reset-password", "login"))
    # The suite registers many accounts from one address. Clear the signup limit for this test.
    client.db.auth_limits.delete_many({"_id": {"$regex": "^signup:"}})
    old_session = register(client, "forgetful")
    bystander = register(client, "bystander")
    time.sleep(1.1)  # Token issue times have one-second resolution.

    # Same answer whether or not the account exists. Only a digest of the token is stored.
    generic = client.post(forgot, json={"identifier": "nobody-here"}).json()
    assert client.post(forgot, json={"identifier": " Forgetful@Example.org "}).json() == generic
    assert len(sent) == 1 and sent[0][:2] == ("forgetful@example.org", "forgetful")
    first = sent[0][2]
    assert client.db.password_resets.find_one({"_id": first}) is None
    assert client.db.password_resets.find_one({"_id": password_reset.digest(first)})
    assert client.post(reset, json={"token": first, "password": "too-short"}).status_code == 422
    assert client.post(forgot, json={"identifier": "forgetful", "extra": 1}).status_code == 422

    # A newer link retires the older one. Each link works once.
    client.post(forgot, json={"identifier": "forgetful"})
    newer = sent[1][2]
    new_password = {"password": "brand-new-password-1"}
    assert client.post(reset, json={"token": first, **new_password}).status_code == 400
    assert client.post(reset, json={"token": newer, **new_password}).status_code == 200
    assert client.post(reset, json={"token": newer, "password": "another-password-12"}).status_code == 400

    # Existing sessions end, the old password stops working, the new one works.
    assert client.get(BASE + "/auth/me", headers=old_session).status_code == 401
    assert client.get(BASE + "/auth/me", headers=bystander).status_code == 200
    assert client.post(login, json={"identifier": "forgetful", "password": "test-password-123"}).status_code == 401
    fresh = client.post(login, json={"identifier": "forgetful", **new_password})
    assert fresh.status_code == 200
    fresh_session = {"Authorization": "Bearer " + fresh.json()["access_token"]}
    assert client.get(BASE + "/auth/me", headers=fresh_session).status_code == 200

    # Expired links fail, and each identifier gets at most three emails per window.
    client.post(forgot, json={"identifier": "forgetful@example.org"})
    expired = sent[2][2]
    past = datetime(2000, 1, 1)
    client.db.password_resets.update_one({"_id": password_reset.digest(expired)}, {"$set": {"expires": past}})
    assert client.post(reset, json={"token": expired, **new_password}).status_code == 400
    before = len(sent)
    assert client.post(forgot, json={"identifier": "forgetful@example.org"}).json() == generic
    assert len(sent) == before + 1
    assert client.post(forgot, json={"identifier": "forgetful@example.org"}).json() == generic
    assert len(sent) == before + 1

    # Admin fallback: password confirmation, members only, recorded on the account.
    owner = register(client, "resetowner")
    delegate = register(client, "resetdelegate")
    member = register(client, "lostmember")

    def uid(name):
        return str(client.db.users.find_one({"username": name})["_id"])

    monkeypatch.setenv("VERBOX_ADMIN_USER_IDS", uid("resetowner"))
    client.db.users.update_one({"username": "resetdelegate"}, {"$set": {"portal_admin": True}})
    route = BASE + "/auth/admin/reset-link"

    def make(actor, target, password="test-password-123"):
        return client.post(route, headers=actor, json={"user_id": uid(target), "password": password})

    assert client.post(route, json={"user_id": uid("lostmember"), "password": "x"}).status_code == 401
    assert make(member, "bystander").status_code == 403
    assert make(owner, "lostmember", password="wrong").status_code == 403
    assert make(owner, "resetowner").status_code == 403
    assert make(owner, "resetdelegate").status_code == 403
    assert make(delegate, "resetowner").status_code == 403
    issued = make(delegate, "lostmember")
    assert issued.status_code == 200 and issued.json()["username"] == "lostmember"
    token = issued.json()["link"].split("#token=")[1]
    assert client.post(reset, json={"token": token, "password": "member-new-password"}).status_code == 200
    history = client.db.users.find_one({"username": "lostmember"})["reset_history"]
    assert [entry["by"] for entry in history] == [uid("resetdelegate")]
    monkeypatch.setenv("VERBOX_ADMIN_USER_IDS", "")


def test_reset_email_template(monkeypatch):
    from backend.auth import mailer

    page = mailer.render_reset_html("<b>x</b>", 'http://localhost/reset-password#token=a"b')
    assert "&lt;b&gt;x&lt;/b&gt;" in page and "<b>x</b>" not in page
    assert page.count("#token=a&quot;b") == 1
    assert "{{" not in page and "<!--" not in page and "cid:verbox-logo" in page

    sent = []
    real = mailer.httpx.AsyncClient
    respond = mailer.httpx.MockTransport(lambda r: sent.append(r) or mailer.httpx.Response(200, json={}))
    monkeypatch.setenv("RESEND_API_KEY", "re_test")
    monkeypatch.setattr(mailer.httpx, "AsyncClient", lambda **_: real(transport=respond))
    asyncio.run(mailer.send_reset_email("a@example.org", "a", "http://localhost/#token=t"))
    body = json.loads(sent[0].content)
    assert body["to"] == ["a@example.org"] and "#token=t" in body["text"]
    assert body["attachments"][0]["content_id"] == "verbox-logo" and body["attachments"][0]["content"]


def test_google_and_github_sign_in(client, monkeypatch):
    from backend.api.routes import oauth

    base = BASE + "/auth/oauth"
    client.db.auth_limits.delete_many({"_id": {"$regex": "^signup:"}})
    for name in ("GOOGLE", "GITHUB"):
        monkeypatch.delenv(name + "_CLIENT_ID", raising=False)
    begin = {"provider": "google", "state": "s" * 40, "code_challenge": "c" * 43}
    assert client.get(base + "/providers").json() == {"providers": []}
    assert client.post(base + "/start", json=begin).status_code == 404
    for name in ("GOOGLE", "GITHUB"):
        monkeypatch.setenv(name + "_CLIENT_ID", "id-" + name)
        monkeypatch.setenv(name + "_CLIENT_SECRET", "secret-" + name)
    assert client.get(base + "/providers").json() == {"providers": ["google", "github"]}
    url = client.post(base + "/start", json=begin).json()["url"]
    assert url.startswith("https://accounts.google.com/") and "secret" not in url
    assert "code_challenge_method=S256" in url and "state=" + "s" * 40 in url
    assert client.post(base + "/start", json={**begin, "provider": "evil"}).status_code == 422

    google, github, emails = {}, {}, []

    def answer(request):
        reply = oauth.httpx.Response
        if request.method == "POST":
            assert b"code_verifier=" + b"v" * 43 in request.content and b"client_secret=" in request.content
            return reply(200, json={"access_token": "t"} if b"code=good" in request.content else {"error": "bad"})
        assert request.headers["authorization"] == "Bearer t"
        if "google" in request.url.host:
            return reply(200, json=google)
        return reply(200, json=emails if request.url.path.endswith("/emails") else github)

    real = oauth.httpx.AsyncClient
    mock = oauth.httpx.MockTransport(answer)
    monkeypatch.setattr(oauth.httpx, "AsyncClient", lambda **kw: real(transport=mock, headers=kw.get("headers")))

    def arrive(provider, code="good", terms=True):
        body = {"provider": provider, "code": code, "code_verifier": "v" * 43, "terms": terms}
        return client.post(base + "/callback", json=body)

    def users(email):
        return client.db.users.count_documents({"email": email})

    # A new person gets an account with trial credits. Signing in again finds the same account.
    google.update(sub="g1", email="Maya@Example.org", email_verified=True)
    assert arrive("google", "stolen").status_code == 400
    # No account is created until the person accepts the terms. Existing accounts are not asked again.
    assert arrive("google", terms=False).json() == {"terms_required": True} and users("maya@example.org") == 0
    first = arrive("google").json()
    assert client.db.users.find_one({"email": "maya@example.org"})["terms_accepted_at"]
    assert arrive("google", terms=False).json()["user"] == first["user"]
    assert first["user"]["username"] == "maya" and first["user"]["credits"] == 50
    assert arrive("google").json()["user"] == first["user"] and users("maya@example.org") == 1
    me = client.get(BASE + "/auth/me", headers={"Authorization": "Bearer " + first["access_token"]})
    assert me.json()["email"] == "maya@example.org"

    # GitHub with the same proven email joins that account.
    github.update(id=77, login="maya-dev")
    emails[:] = [
        {"email": "other@example.org", "primary": False, "verified": True},
        {"email": "maya@example.org", "primary": True, "verified": True},
    ]
    assert arrive("github").json()["user"]["username"] == "maya"

    # Unverified provider emails are refused. A taken username gets a suffix.
    google.update(sub="g2", email="new@example.org", email_verified=False)
    assert arrive("google").status_code == 409 and users("new@example.org") == 0
    emails[:] = [{"email": "gh@example.org", "primary": True, "verified": False}]
    github.update(id=78, login="maya")
    assert arrive("github").status_code == 409
    emails[0]["verified"] = True
    assert arrive("github").json()["user"]["username"].startswith("maya-")

    # An account from before sign-up codes is never handed over without its password.
    register(client, "squatter")
    client.db.users.update_one({"username": "squatter"}, {"$unset": {"email_verified": ""}})
    google.update(sub="g3", email="squatter@example.org", email_verified=True)
    pending = arrive("google").json()
    assert set(pending) == {"link_token"}
    guess = {"token": pending["link_token"], "password": "wrong"}
    assert client.post(base + "/link", json=guess).status_code == 401
    assert client.db.identities.find_one({"_id": "google:g3"}) is None
    right = {**guess, "password": "test-password-123"}
    assert client.post(base + "/link", json=right).json()["user"]["username"] == "squatter"
    assert client.post(base + "/link", json=right).status_code == 400
    assert arrive("google").json()["user"]["username"] == "squatter"


def test_rate_limits_count_dashboard_visitors_separately(client, monkeypatch):
    from backend.auth import source

    key = "test-proxy-secret-with-32-characters!"
    monkeypatch.setattr(source, "PROXY_SECRET", key)
    client.db.auth_limits.delete_many({"_id": {"$regex": "^reset:"}})

    def attempt(address, proxy=key):
        headers = {"X-VerboX-Client": address, "X-VerboX-Proxy": proxy}
        body = {"token": "x" * 40, "password": "long-enough-password"}
        return client.post(BASE + "/auth/reset-password", json=body, headers=headers).status_code

    # One visitor using up the limit does not affect another.
    assert [attempt("203.0.113.5") for _ in range(21)] == [400] * 20 + [429]
    assert attempt("203.0.113.6") == 400

    # Changing address without the right secret does not avoid the limit or use up a visitor's.
    faked = [attempt(f"198.51.100.{i}", "wrong") for i in range(21)]
    assert faked == [400] * 20 + [429]
    assert attempt("198.51.100.1") == 400

    # An IPv6 network counts once, and an IPv4 address counts the same in either notation.
    assert [attempt(f"2001:db8:1:2::{i:x}") for i in range(21)] == [400] * 20 + [429]
    assert attempt("2001:db8:1:3::1") == 400
    assert attempt("::ffff:203.0.113.5") == 429
    # A malformed address falls back to the shared limit, which is already used up.
    assert attempt("not-an-address") == 429
    client.db.auth_limits.delete_many({"_id": {"$regex": "^reset:"}})


def test_signup_needs_the_emailed_code(client, monkeypatch):
    client.db.auth_limits.delete_many({"_id": {"$regex": "^signup"}})
    start, verify, resend = (BASE + "/auth/signup" + p for p in ("", "/verify", "/resend"))
    person = {"username": "Ravi", "email": "Ravi@Example.org", "password": "test-password-123", "terms": True}

    def users():
        return client.db.users.count_documents({"email": "ravi@example.org"})

    def wrong(code):
        return f"{(int(code) + 1) % 1_000_000:06d}"

    # Nothing exists until the code comes back. Neither the code nor the token is stored readable.
    token = client.post(start, json=person).json()["verify_token"]
    code = client.codes["ravi@example.org"]
    pending = client.db.signups.find_one({"username": "ravi"})
    assert users() == 0 and token not in str(pending) and code != pending["code"]
    login = {"identifier": "ravi", "password": person["password"]}
    assert client.post(BASE + "/auth/login", json=login).status_code == 401
    assert client.post(verify, json={"token": "x" * 40, "code": code}).status_code == 410
    assert client.post(verify, json={"token": token, "code": "12ab56"}).status_code == 422

    # Five wrong guesses use up the code, even if the next one is right.
    guesses = [client.post(verify, json={"token": token, "code": wrong(code)}).status_code for _ in range(5)]
    assert guesses == [400] * 5
    assert client.post(verify, json={"token": token, "code": code}).status_code == 429 and users() == 0

    # A new code has a short wait and retires the old one.
    assert client.post(resend, json={"token": token}).status_code == 429
    early = {"$set": {"sent_at": datetime.now(timezone.utc) - timedelta(minutes=1)}}
    client.db.signups.update_one({"username": "ravi"}, early)
    monkeypatch.setattr(auth.secrets, "randbelow", lambda _: int(wrong(code)))
    assert client.post(resend, json={"token": token}).status_code == 200
    assert client.post(verify, json={"token": token, "code": code}).status_code == 400
    done = client.post(verify, json={"token": token, "code": wrong(code)})
    assert done.status_code == 201 and done.json()["user"]["credits"] == 50
    saved = client.db.users.find_one({"username": "ravi"})
    assert saved["email_verified"] is True and saved["terms_accepted_at"]
    assert client.post(BASE + "/auth/login", json=login).status_code == 200
    # The code works once, and the name and email are now taken.
    assert client.post(verify, json={"token": token, "code": wrong(code)}).status_code == 410
    assert client.post(start, json=person).status_code == 409 and users() == 1

    # Two people can start with one username. The first to confirm gets it.
    tokens = [
        client.post(start, json={**person, "username": "same", "email": f"{n}@example.org"}).json()["verify_token"]
        for n in ("one", "two")
    ]
    first, second = (
        client.post(verify, json={"token": t, "code": client.codes[f"{n}@example.org"]}).status_code
        for t, n in zip(tokens, ("one", "two"))
    )
    assert (first, second) == (201, 409)

    # An expired sign-up cannot be finished, and a failed email is reported.
    late = client.post(start, json={**person, "username": "late", "email": "late@example.org"}).json()
    past = {"$set": {"expires": datetime.now(timezone.utc) - timedelta(seconds=1)}}
    client.db.signups.update_one({"username": "late"}, past)
    proof = {"token": late["verify_token"], "code": client.codes["late@example.org"]}
    assert client.post(verify, json=proof).status_code == 410

    async def fail(*_):
        return False

    monkeypatch.setattr(auth, "send_signup_code", fail)
    assert client.post(start, json={**person, "username": "nomail", "email": "nomail@example.org"}).status_code == 503


def test_signup_code_email():
    from backend.auth.mailer import render

    page = render("verify_email.html", username="<b>eve</b>", code="012345")
    assert "012345" in page and "&lt;b&gt;eve" in page and "<b>eve" not in page
    assert "{{" not in page and "<!--\n" not in page and "cid:verbox-logo" in page


def test_existing_accounts_accept_updated_terms(client, monkeypatch):
    from backend.auth import deps

    client.db.auth_limits.delete_many({"_id": {"$regex": "^signup"}})
    session, other = register(client, "termsuser"), register(client, "termsother")

    def due(headers=session):
        return client.get(BASE + "/auth/me", headers=headers).json()["terms_due"]

    # A new account accepted at sign-up. An account from before that box never did.
    assert due() is False
    for name in ("termsuser", "termsother"):
        client.db.users.update_one({"username": name}, {"$unset": {"terms_accepted_at": ""}})
    assert due() is True
    assert client.post(BASE + "/auth/terms", json={"terms": True}).status_code == 401
    for body in ({}, {"terms": False}):
        assert client.post(BASE + "/auth/terms", json=body, headers=session).status_code == 422
    assert due() is True
    assert client.post(BASE + "/auth/terms", json={"terms": True}, headers=session).status_code == 200
    assert due() is False and due(other) is True

    # Moving the date asks everyone again.
    monkeypatch.setattr(deps, "TERMS_UPDATED", datetime.now(timezone.utc) + timedelta(seconds=1))
    assert due() is True
