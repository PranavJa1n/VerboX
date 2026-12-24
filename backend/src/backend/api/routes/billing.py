import re
from datetime import timedelta
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, model_validator

from backend.auth.deps import admin, configured_admin_ids, get_current_user
from backend.billing import SIGNUP_CREDITS, now, reconcile
from backend.mongo_util.mongo_client import mongo_client

router = APIRouter()


class CreditRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    amount: int = Field(strict=True, ge=1, le=100_000)
    kind: Literal["paid", "student"] = "paid"
    note: str = Field(default="", max_length=500)

    @model_validator(mode="after")
    def student_details(self):
        if self.kind == "student" and not self.note:
            raise ValueError("Include your school and project.")
        return self


class Decision(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    status: Literal["granted", "declined"]
    amount: int = Field(strict=True, ge=0, le=100_000)
    note: str = Field(default="", max_length=500)

    @model_validator(mode="after")
    def correct_amount(self):
        if (self.status == "granted") != (self.amount > 0):
            raise ValueError("Grants require a positive amount. Declines require zero.")
        return self


@router.get("")
async def billing(user: dict = Depends(get_current_user)):
    await reconcile(user["username"])
    account = await mongo_client.users.find_one(
        {"username": user["username"]},
        {
            "_id": 0,
            "credits": 1,
            "credit_started_at": 1,
            "audit_count": 1,
            "usage": 1,
            "credit_request": 1,
            "credit_history": {"$slice": -50},
        },
    )
    return {**account, "signup_credits": SIGNUP_CREDITS, "email": user["email"]}


@router.post("/requests", status_code=201)
async def request_credits(body: CreditRequest, user: dict = Depends(get_current_user)):
    item = {**body.model_dump(), "id": uuid4().hex, "status": "pending", "created_at": now()}
    result = await mongo_client.users.update_one(
        {"username": user["username"], "credit_request": {"$exists": False}},
        {"$set": {"credit_request": item}},
    )
    if not result.modified_count:
        raise HTTPException(409, "You already have an open request.")
    return item


@router.get("/admin")
async def inbox(offset: int = Query(0, ge=0), user: dict = Depends(admin)):
    cursor = (
        mongo_client.users.find(
            {"credit_request.status": "pending"},
            {
                "_id": 0,
                "username": 1,
                "email": 1,
                "credits": 1,
                "credit_request": 1,
            },
        )
        .sort("credit_request.created_at", 1)
        .skip(offset)
    )
    items = await cursor.to_list(length=51)
    return {"items": items[:50], "more": len(items) > 50}


class DirectoryQuery(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    search: str = Field(default="", max_length=254)
    admins_only: bool = Field(default=False, strict=True)
    offset: int = Field(default=0, ge=0, strict=True)
    sort: Literal["username", "created_at", "last_active_at", "active_ms", "spent", "credits"] = "created_at"
    direction: Literal["asc", "desc"] = "desc"


@router.post("/admin/users")
async def directory(query: DirectoryQuery, user: dict = Depends(admin)):
    """Read-only admin directory. Keep names and emails out of query-string logs."""
    page_size = 25
    order = {query.sort: 1 if query.direction == "asc" else -1}
    order.setdefault("username", 1)
    match = {}
    if query.search:
        term = {"$regex": re.escape(query.search), "$options": "i"}
        match = {"$or": [{"username": term}, {"email": term}]}
    if query.admins_only:
        match["role"] = {"$in": ["admin", "configured_admin"]}

    # audit_count includes live reservations. Only count settled work, independent
    # of the short usage history, signup grants, manual top-ups and refunds.
    held = {
        "$sum": {
            "$map": {
                "input": {"$objectToArray": {"$ifNull": ["$reservations", {}]}},
                "as": "hold",
                "in": {"$subtract": [0, "$$hold.v.amount"]},
            }
        }
    }
    projection = {
        "_id": 0,
        "user_id": {"$toString": "$_id"},
        "is_self": {"$eq": ["$username", user["username"]]},
        "role": {
            "$cond": [
                {"$in": [{"$toString": "$_id"}, sorted(configured_admin_ids())]},
                "configured_admin",
                {"$cond": [{"$eq": ["$portal_admin", True]}, "admin", "member"]},
            ]
        },
        "admin_version": {"$ifNull": ["$admin_version", 0]},
        "username": 1,
        "email": 1,
        "created_at": {"$ifNull": ["$created_at", None]},
        "last_active_at": {"$ifNull": ["$portal_last_at", None]},
        "active_ms": {"$ifNull": ["$portal_active_ms", None]},
        "credits": {"$ifNull": ["$credits", None]},
        "spent": {"$max": [0, {"$subtract": [{"$ifNull": ["$audit_count", 0]}, held]}]},
        "pending": {"$eq": [{"$ifNull": ["$credit_request.status", ""]}, "pending"]},
    }
    summary = {
        "_id": None,
        "users": {"$sum": 1},
        "active_week": {"$sum": {"$cond": [{"$gte": ["$last_active_at", now() - timedelta(days=7)]}, 1, 0]}},
        "spent": {"$sum": "$spent"},
        "active_ms": {"$sum": "$active_ms"},
        "pending": {"$sum": {"$cond": ["$pending", 1, 0]}},
    }
    cursor = await mongo_client.users.aggregate(
        [
            {"$project": projection},
            {
                "$facet": {
                    "summary": [{"$group": summary}, {"$project": {"_id": 0}}],
                    "matches": [{"$match": match}, {"$count": "count"}],
                    "items": [
                        {"$match": match},
                        {"$sort": order},
                        {"$skip": query.offset},
                        {"$limit": page_size},
                    ],
                }
            },
        ]
    )
    result = await cursor.next()
    return {
        "summary": result["summary"][0],
        "total": result["matches"][0]["count"] if result["matches"] else 0,
        "page_size": page_size,
        "items": result["items"],
    }


@router.post("/admin/{request_id}")
async def resolve(request_id: str, body: Decision, user: dict = Depends(admin)):
    query = {"credit_request.id": request_id, "credit_request.status": "pending"}
    account = await mongo_client.users.find_one(query, {"credit_request": 1, "username": 1})
    if not account:
        raise HTTPException(409, "Request is no longer pending.")
    entry = {
        **account["credit_request"],
        "status": body.status,
        "granted": body.amount,
        "response": body.note,
        "decided_at": now(),
        "decided_by": user["username"],
    }
    # Compare-and-set ties the grant, operator record and request closure together.
    result = await mongo_client.users.update_one(
        {**query, "_id": account["_id"]},
        {
            "$unset": {"credit_request": ""},
            "$inc": {"credits": body.amount},
            "$push": {"credit_history": entry},
        },
    )
    if not result.modified_count:
        raise HTTPException(409, "Request was already processed.")
    return entry
