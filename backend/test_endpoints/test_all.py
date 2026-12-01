import requests
from datetime import datetime
import uuid
import time

BASE = "http://localhost:8000/api/v1"


def log(label, resp):
    print(f"\n{'='*50}\n{label}\nStatus: {resp.status_code}\n{resp.json()}")


def new_span(tool_name, arguments, result=None, agent_id="agent_1", trace_id=None, reasoning=None):
    span = {
        "trace_id": trace_id or str(uuid.uuid4()),
        "span_id": str(uuid.uuid4()),
        "agent_id": agent_id,
        "gen_ai.operation.name": "tool_call",
        "gen_ai.tool.name": tool_name,
        "gen_ai.tool.call.arguments": arguments,
        "gen_ai.tool.call.result": result,
        "start_time": datetime.utcnow().isoformat(),
        "end_time": datetime.utcnow().isoformat(),
    }
    if reasoning:
        span["reasoning_snippet"] = reasoning
    return span


def poll_for_verdicts(trace_id, timeout=20, interval=2):
    """Polls /feedback/review until a verdict for this trace_id shows up, instead of guessing a sleep duration."""
    waited = 0
    while waited < timeout:
        r = requests.get(f"{BASE}/feedback/review?limit=20")
        items = r.json().get("items", [])
        matches = [v for v in items if v.get("trace_id") == trace_id]
        if matches:
            return matches
        time.sleep(interval)
        waited += interval
    return []


# ── 1. Policy: allow ─────────────────────────────────────────────
r = requests.post(f"{BASE}/evaluate/", json={
    "agent_id": "agent_1", "tool_name": "scale_asg_tool",
    "arguments": {"new_capacity": 5}, "policy": "system_defaults"
})
log("Policy ALLOW (capacity=5)", r)

# ── 2. Policy: block ─────────────────────────────────────────────
r = requests.post(f"{BASE}/evaluate/", json={
    "agent_id": "agent_1", "tool_name": "scale_asg_tool",
    "arguments": {"new_capacity": 15}, "policy": "system_defaults"
})
log("Policy BLOCK (capacity=15)", r)

# ── 3. Dedup: first call claims it ───────────────────────────────
r = requests.post(f"{BASE}/evaluate/", json={
    "agent_id": "agent_1", "tool_name": "get_server_status",
    "arguments": {"server": "prod-db"}, "policy": "system_defaults"
})
log("Dedup FIRST CALL (allow + claim)", r)

# ── 4. Ingest the result so dedup can resolve the claim ──────────
span = new_span("get_server_status", {"server": "prod-db"}, result={"status": "healthy"})
r = requests.post(f"{BASE}/traces/", json=span)
log("Trace ingested (resolves dedup claim)", r)
time.sleep(1)

# ── 5. Dedup: second call, same args → cache hit ─────────────────
r = requests.post(f"{BASE}/evaluate/", json={
    "agent_id": "agent_2", "tool_name": "get_server_status",
    "arguments": {"server": "prod-db"}, "policy": "system_defaults"
})
log("Dedup SECOND CALL (should be cache_hit)", r)

# ── 6. Contradiction: two agents, same trace, conflicting claims ─
trace_id = str(uuid.uuid4())

span_a = new_span("check_service", {"service": "frontend"}, result={"status": "down"},
                   agent_id="agent_1", trace_id=trace_id,
                   reasoning="The frontend service is completely offline and not responding.")
requests.post(f"{BASE}/traces/", json=span_a)

span_b = new_span("check_service", {"service": "frontend"}, result={"status": "healthy"},
                   agent_id="agent_2", trace_id=trace_id,
                   reasoning="The frontend service is running normally and responding to requests.")
requests.post(f"{BASE}/traces/", json=span_b)
print(f"\nBoth spans ingested for trace {trace_id}")

time.sleep(2)  # let both spans finish saving before triggering the batch pass

r = requests.post(f"{BASE}/traces/{trace_id}/complete")
log("Contradiction batch pass triggered", r)

# ── 7. Poll until the contradiction verdict actually appears ─────
verdicts = poll_for_verdicts(trace_id)

contradiction_found = False
for v in verdicts:
    for flag in v.get("flags", []):
        if flag.get("type") == "multi_agent_contradiction":
            contradiction_found = True
            print(f"\n🚨 Contradiction confirmed: {flag.get('reason')} (severity {flag.get('severity')})")

if not contradiction_found:
    print("\nNo contradiction verdict found within the timeout.")

# ── 8. Human feedback: label + context + metrics ─────────────────
if verdicts:
    verdict_id = verdicts[0]["verdict_id"]

    r = requests.post(f"{BASE}/feedback/label", json={
        "verdict_id": verdict_id, "reviewer": "pranav",
        "reviewer_verdict": "agree", "correction_note": "Confirmed, logs back this up."
    })
    log("Label submitted", r)

    r = requests.get(f"{BASE}/feedback/verdict/{verdict_id}")
    log("Verdict context", r)

r = requests.get(f"{BASE}/feedback/metrics")
log("Agreement metrics", r)