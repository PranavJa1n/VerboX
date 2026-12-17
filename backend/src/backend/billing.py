"""Account balance and metering. Every balance transition is a single conditional write."""

from datetime import datetime, timezone
from uuid import uuid4

from fastapi import HTTPException

from backend.mongo_util.mongo_client import mongo_client

SIGNUP_CREDITS = 50


def now():
    return datetime.now(timezone.utc)


def new_account() -> dict:
    return {"credits": SIGNUP_CREDITS, "audit_count": 0, "credit_history": [], "credit_started_at": now()}


async def initialize_balance(username: str):
    # Existing accounts receive the same trial once, including SDK-only accounts.
    await mongo_client.users.update_one(
        {"username": username, "credits": {"$exists": False}}, {"$set": new_account()}
    )


async def reserve(username: str, count: int, kind: str, reference: str) -> str:
    ticket = uuid4().hex
    event = {"id": ticket, "at": now(), "kind": kind, "reference": reference, "amount": -count}
    result = await mongo_client.users.update_one(
        {"username": username, "credits": {"$gte": count}},
        {
            "$inc": {"credits": -count, "audit_count": count},
            "$set": {f"reservations.{ticket}": event},
            "$push": {"usage": {"$each": [event], "$slice": -50}},
        },
    )
    if not result.modified_count:
        raise HTTPException(402, f"This audit needs {count} credits. Request credits in Billing.")
    return ticket


async def settle(username: str, ticket: str, *, refund: bool = False):
    field = f"reservations.{ticket}"
    query = {"username": username, field: {"$exists": True}}
    update = {"$unset": {field: ""}}
    if refund:
        account = await mongo_client.users.find_one(query, {field: 1})
        if account is None:
            return
        event = account["reservations"][ticket]
        amount = -event["amount"]
        credit = {**event, "kind": "refund", "amount": amount, "at": now()}
        update["$inc"] = {"credits": amount, "audit_count": -amount}
        update["$push"] = {"usage": {"$each": [credit], "$slice": -50}}
    await mongo_client.users.update_one(query, update)


async def reconcile(username: str):
    """Recover holds left by interrupted background jobs on the next billing read."""
    from datetime import timedelta

    account = await mongo_client.users.find_one({"username": username}, {"reservations": 1})
    cutoff = (now() - timedelta(hours=1)).replace(tzinfo=None)
    for ticket, event in account.get("reservations", {}).items():
        if event["at"] > cutoff:
            continue
        done = await mongo_client.verdicts.find_one({"username": username, "ticket": ticket}, {"_id": 1})
        if not done and event["kind"] == "comparison":
            done = await mongo_client.db.batches.find_one({"ticket": ticket, "completed": True})
        await settle(username, ticket, refund=not done)
