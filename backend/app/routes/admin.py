"""Everything for the owner. Every route here needs an admin login."""

import re
import secrets
from collections import Counter
from datetime import date, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo.errors import DuplicateKeyError

from app import bookings, customers, data, database, files, mail, rules, schemas, workflow
from app.security import AdminUser, admin_user, limit
from app.shared import (
    csv_file,
    load_settings,
    message_files,
    message_view,
    reset_settings,
    save_settings,
)

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(admin_user)])


# ---------------------------------------------------------------- orders


@router.get("/orders")
async def list_orders(
    status: str | None = None,
    kind: Annotated[Literal["repair", "accessory"] | None, Query(alias="type")] = None,
    q: Annotated[str, Query(max_length=100)] = "",
    count: Annotated[int, Query(ge=1, le=500)] = 100,
    skip: Annotated[int, Query(ge=0)] = 0,
):
    where: dict = {}
    if status:
        where["status"] = status
    if kind:
        where["type"] = kind
    if q.strip():
        pattern = {"$regex": re.escape(q.strip()), "$options": "i"}
        fields = ("_id", "customer.name", "customer.phone", "customer.postcode", "customer.email")
        where["$or"] = [{field: pattern} for field in fields]
    found = database.db.orders.find(where).sort("createdAt", -1).skip(skip).limit(count)
    return {
        "items": [bookings.admin_view(o) async for o in found],
        "total": await database.db.orders.count_documents(where),
    }


@router.get("/schedule")
async def schedule(
    start: Annotated[date, Query(alias="from")], end: Annotated[date, Query(alias="to")]
):
    """Repair visits between two days, in time order."""
    if end < start or end - start > timedelta(days=100):
        raise HTTPException(422, "Choose a range of up to 100 days.")
    where = {
        "type": "repair",
        "status": {"$ne": "cancelled"},
        "slot.date": {"$gte": start.isoformat(), "$lte": end.isoformat()},
    }
    found = database.db.orders.find(where).sort([("slot.date", 1), ("slot.start", 1)])
    return [bookings.admin_view(o) async for o in found]


@router.post("/orders", status_code=201)
async def new_booking(booking: schemas.RepairBooking):
    """For customers who phone or message. The same rules as the website apply."""
    order, _ = await bookings.create_repair(booking, by_admin=True)
    return bookings.admin_view(order)


@router.get("/orders/{ref}")
async def get_order(ref: str):
    return bookings.admin_view(await bookings.get(ref))


@router.patch("/orders/{ref}")
async def update_order(ref: str, patch: schemas.OrderPatch):
    order = await bookings.get(ref)
    return bookings.admin_view(await workflow.update_order(order, patch))


@router.delete("/orders/{ref}")
async def delete_order(ref: str):
    order = await bookings.get(ref)
    await database.db.orders.delete_one({"_id": order["_id"]})
    await database.db.notifications.delete_many({"orderRef": order["_id"]})
    files.delete(*files.of_order(order))
    return {"ok": True}


@router.post("/orders/{ref}/status")
async def change_status(ref: str, change: schemas.StatusChange):
    order = await workflow.change_status(ref, change)
    view = bookings.admin_view(order)
    if change.status == "confirmed" and order["type"] == "repair":
        view["emailStatus"] = await mail.confirmed(order)
    if change.status == "on-the-way" and order["type"] == "accessory":
        view["emailStatus"] = await mail.out_for_delivery(order)
    if change.status == "completed":
        business = (await load_settings())["business"]
        view["emailStatus"] = await mail.completed(order, business.get("reviewLink", ""))
    return view


@router.post("/orders/{ref}/undo")
async def undo(ref: str):
    """Undo the last status step (within 10 minutes)."""
    return bookings.admin_view(await workflow.undo_status(ref))


@router.post("/orders/{ref}/reschedule")
async def reschedule(ref: str, chosen: schemas.SlotChoice):
    return bookings.admin_view(await workflow.admin_reschedule(ref, chosen))


@router.post("/orders/{ref}/quote")
async def send_quote(ref: str, quote: schemas.Quote):
    order = await bookings.get(ref)
    return bookings.admin_view(await workflow.send_quote(order, quote))


@router.post("/orders/{ref}/messages", status_code=201)
async def send_chat(ref: str, message: schemas.ChatMessage):
    order = await bookings.get(ref)
    return bookings.admin_view(await workflow.add_message(order, "admin", message))


@router.post("/orders/{ref}/messages/read")
async def read_chat(ref: str):
    order = await bookings.get(ref)
    return bookings.admin_view(await workflow.mark_messages_read(order, "admin"))


@router.put("/orders/{ref}/location")
async def share_location(ref: str, location: schemas.TechLocation):
    """The technician's phone sends this every few seconds while on the way."""
    await workflow.set_location(ref, {**location.to_doc(), "at": rules.utcnow()})
    return {"ok": True}


@router.delete("/orders/{ref}/location")
async def stop_sharing(ref: str):
    await workflow.set_location(ref, None)
    return {"ok": True}


# ---------------------------------------------------------------- reports


async def _orders_between(start: date | None, end: date | None):
    end = end or rules.london_now().date()
    start = start or end - timedelta(days=29)
    if start > end or end - start > timedelta(days=1100):
        raise HTTPException(422, "Choose a date range of up to 3 years.")
    where = {
        "createdAt": {
            "$gte": rules.london_datetime(start, 0),
            "$lt": rules.london_datetime(end + timedelta(days=1), 0),
        }
    }
    found = await database.db.orders.find(where).sort("createdAt", -1).to_list()
    return start, end, found


def _ranked(counter: Counter, top: int | None = None) -> list[dict]:
    return [{"label": k, "value": v} for k, v in counter.most_common(top) if k]


ReportFrom = Annotated[date | None, Query(alias="from")]
ReportTo = Annotated[date | None, Query(alias="to")]


@router.get("/reports/summary")
async def report_summary(
    start: ReportFrom = None, end: ReportTo = None, by: Literal["week", "month"] = "week"
):
    start, end, orders = await _orders_between(start, end)
    names = (await load_settings())["serviceNames"]
    done = [o for o in orders if o["status"] == "completed" and o["price"] is not None]
    repairs = [o for o in orders if o["type"] == "repair"]
    revenue = round(sum(o["price"] for o in done), 2)
    parts = round(sum((o["receipt"] or {}).get("partsCost") or 0 for o in done), 2)

    periods: dict[date, float] = {}
    for order in done:
        day = rules.london_day(order["createdAt"])
        first = day - timedelta(days=day.weekday()) if by == "week" else day.replace(day=1)
        periods[first] = round(periods.get(first, 0) + order["price"], 2)

    finished = sum(o["status"] == "completed" for o in repairs)
    return {
        "from": start,
        "to": end,
        "revenue": revenue,
        "partsCost": parts,
        "profit": round(revenue - parts, 2),
        "completedJobs": len(done),
        "averageJob": round(revenue / len(done), 2) if done else 0,
        "conversionPercent": round(finished / len(repairs) * 100) if repairs else 0,
        "byPeriod": [{"start": k, "revenue": v} for k, v in sorted(periods.items())],
        "byProblem": _ranked(
            Counter(data.issue_name(i, names) for o in repairs for i in o["issues"]), 8
        ),
        "byBrand": _ranked(Counter(o["device"]["brand"] for o in repairs if o["device"]), 8),
        "cancelReasons": _ranked(
            Counter(
                o["cancelReason"] or "No reason given"
                for o in orders
                if o["status"] == "cancelled"
            )
        ),
        "busiestDays": _ranked(
            Counter(f"{date.fromisoformat(o['slot']['date']):%a}" for o in repairs if o["slot"])
        ),
    }


@router.get("/reports/orders.csv")
async def report_csv(start: ReportFrom = None, end: ReportTo = None):
    start, end, orders = await _orders_between(start, end)
    names = (await load_settings())["serviceNames"]
    header = [
        "Reference", "Created", "Type", "Status", "Customer", "Postcode", "Device", "Problem",
        "Visit date", "Price (GBP)", "Parts cost (GBP)", "Payment", "Cancel reason",
    ]
    rows = []
    for o in orders:
        device = o["device"] or {}
        receipt = o["receipt"] or {}
        rows.append(
            [
                o["_id"],
                rules.london_day(o["createdAt"]),
                o["type"],
                o["status"],
                o["customer"]["name"],
                o["customer"]["postcode"],
                f"{device.get('brand', '')} {device.get('model', '')}".strip(),
                "; ".join(data.issue_name(i, names) for i in o["issues"]),
                (o["slot"] or {}).get("date"),
                o["price"],
                receipt.get("partsCost"),
                receipt.get("payment") or o["payMethod"],
                o["cancelReason"],
            ]
        )
    return csv_file(f"fixzeno-report-{start}-to-{end}.csv", header, rows)


# ---------------------------------------------------------------- customers


@router.get("/customers")
async def list_customers(q: Annotated[str, Query(max_length=100)] = ""):
    return await customers.listing(q)


@router.get("/customers/export.csv")
async def export_customers():
    header = [
        "Name", "Email", "Phone", "Postcode", "First booking", "Orders", "Completed",
        "Total spent (GBP)", "Last order", "Last contacted",
    ]

    def day(moment):
        return rules.london_day(moment) if moment else ""

    rows = [
        [
            c["name"], c["email"], c["phone"], c["postcode"], day(c["createdAt"]),
            c["orderCount"], c["completed"], c["spent"], day(c["lastOrder"]),
            day(c["lastContactedAt"]),
        ]
        for c in await customers.listing()
    ]
    return csv_file("fixzeno-customers.csv", header, rows)


@router.patch("/customers/meta")
async def customer_meta(change: schemas.CustomerMeta):
    """Follow-up date and "seen"."""
    await customers.update_meta(change)
    return {"ok": True}


@router.post("/customers/notes", status_code=201)
async def add_note(note: schemas.CustomerNote, user: AdminUser):
    return await customers.add_note(note, user["name"])


@router.patch("/customers/notes/{note_id}")
async def edit_note(note_id: str, note: schemas.NoteText):
    await customers.edit_note(note_id, note.text)
    return {"ok": True}


@router.delete("/customers/notes/{note_id}")
async def delete_note(note_id: str):
    await customers.delete_note(note_id)
    return {"ok": True}


@router.post("/customers/follow-ups", status_code=201)
async def log_follow_up(entry: schemas.FollowUp):
    await customers.log_follow_up(entry)
    return {"ok": True}


@router.post("/customers/erase")
async def erase_customer(key: schemas.CustomerKey):
    """UK GDPR erasure. This cannot be undone."""
    await customers.erase(key.id)
    return {"ok": True}


# ---------------------------------------------------------------- settings, stock, templates


@router.get("/settings")
async def get_settings():
    return await load_settings()


@router.put("/settings")
async def put_settings(change: schemas.SettingsChange):
    """Working hours, time off ("block time"), service area, business details and prices."""
    return await save_settings(change)


@router.delete("/settings")
async def restore_default_settings():
    return await reset_settings()


MAX_NEW_ACCESSORIES = 200


def _accessory(document: dict) -> dict:
    result = database.out(document)
    if result.get("image"):
        result["image"] = files.url(result["image"])
    return result


@router.get("/accessories")
async def list_accessories():
    found = database.db.accessories.find().sort([("category", 1), ("name", 1)])
    return [_accessory(a) async for a in found]


@router.post("/accessories", status_code=201)
async def add_accessory(item: schemas.NewAccessory):
    """A new item for the shop. The built-in items are always there; these are extra."""
    if await database.db.accessories.count_documents({"custom": True}) >= MAX_NEW_ACCESSORIES:
        raise HTTPException(409, "That is the most extra items we can keep. Delete one first.")
    document = {
        "_id": f"acc-{secrets.token_hex(4)}",
        "name": item.name,
        "text": item.text,
        "group": item.group,
        "category": item.group,
        "price": item.price,
        "stock": item.stock,
        "low": item.low,
        "image": await files.save_picture(item.photo),
        "custom": True,
    }
    await database.db.accessories.insert_one(document)
    return _accessory(document)


@router.patch("/accessories/{item_id}")
async def update_accessory(item_id: str, patch: schemas.AccessoryPatch):
    """`stock: null` stops tracking stock. `price: null` means "price to confirm"."""
    found = await database.db.accessories.find_one({"_id": item_id})
    if not found:
        raise HTTPException(404, "Item not found.")
    changes = patch.to_doc(exclude_unset=True)
    for key in ("name", "text", "group", "low"):  # these can't be empty
        if key in changes and changes[key] is None:
            del changes[key]
    if "group" in changes:
        changes["category"] = changes["group"]
    if "photo" in changes:
        changes["image"] = await files.save_picture(changes.pop("photo"), found.get("image"))
    if changes:
        await database.db.accessories.update_one({"_id": item_id}, {"$set": changes})
        if "image" in changes and changes["image"] != found.get("image"):
            files.delete(found.get("image"))
        found = await database.db.accessories.find_one({"_id": item_id})
    return _accessory(found)


@router.delete("/accessories/{item_id}")
async def delete_accessory(item_id: str):
    """Only items you added. The built-in ones come back at start-up: set their stock to 0."""
    found = await database.db.accessories.find_one({"_id": item_id})
    if not found:
        raise HTTPException(404, "Item not found.")
    if not found.get("custom"):
        raise HTTPException(409, "Built-in items can’t be deleted. Set the stock to 0 to hide it.")
    await database.db.accessories.delete_one({"_id": item_id})
    files.delete(found.get("image"))
    return {"deleted": True}


@router.get("/templates")
async def get_templates():
    return (await database.db.config.find_one({"_id": "templates"}))["list"]


@router.put("/templates")
async def put_templates(templates: list[schemas.Template]):
    """Replaces the whole list."""
    if len(templates) > 50 or len({t.id for t in templates}) != len(templates):
        raise HTTPException(422, "Use up to 50 templates, each with its own id.")
    rows = [t.to_doc() for t in templates]
    await database.db.config.update_one({"_id": "templates"}, {"$set": {"list": rows}})
    return rows


def _preferences(saved: dict) -> dict:
    """emailReady: whether the server has SMTP settings, so the switch can work."""
    return {**schemas.Preferences.model_validate(saved).to_doc(), "emailReady": mail.ready()}


@router.get("/preferences")
async def get_preferences(user: AdminUser):
    return _preferences(user["adminPrefs"])


@router.post("/preferences/test-email", dependencies=[limit("test-email", 5, 600)])
async def send_test_email(user: AdminUser):
    """Sends a short email to the logged-in admin, to check the email settings in .env."""
    return {"result": await mail.test_message(user["email"])}


@router.put("/preferences")
async def put_preferences(preferences: schemas.Preferences, user: AdminUser):
    saved = preferences.to_doc()
    await database.db.users.update_one({"_id": user["_id"]}, {"$set": {"adminPrefs": saved}})
    return _preferences(saved)


# ---------------------------------------------------------------- notifications


async def _add_due_follow_ups() -> None:
    """Follow-ups due today become one notification per customer per day."""
    today = rules.london_now().date().isoformat()
    async for customer in database.db.customers.find({"followUpDate": {"$lte": today}}):
        key = f"follow-up:{customer['_id']}:{today}"
        try:
            await database.db.notifications.update_one(
                {"dedupeKey": key},
                {
                    "$setOnInsert": {
                        "type": "follow_up_due",
                        "title": "Follow-up due",
                        "body": "A customer is waiting for your follow-up.",
                        "link": "/admin?tab=customers",
                        "orderRef": None,
                        "read": False,
                        "createdAt": rules.utcnow(),
                    }
                },
                upsert=True,
            )
        except DuplicateKeyError:
            pass


@router.get("/notifications")
async def notifications(count: Annotated[int, Query(ge=1, le=500)] = 100):
    await _add_due_follow_ups()
    found = database.db.notifications.find({}, {"dedupeKey": 0}).sort("createdAt", -1)
    return {
        "items": [database.out(n) async for n in found.limit(count)],
        "unread": await database.db.notifications.count_documents({"read": False}),
    }


@router.post("/notifications/read-all")
async def read_all_notifications():
    await database.db.notifications.update_many({}, {"$set": {"read": True}})
    return {"ok": True}


@router.post("/notifications/{notification_id}/read")
async def read_notification(notification_id: str):
    where = {"_id": database.object_id(notification_id)}
    await database.db.notifications.update_one(where, {"$set": {"read": True}})
    return {"ok": True}


# ---------------------------------------------------------------- contact messages


async def _message(message_id: str, change: dict | None = None) -> dict:
    where = {"_id": database.object_id(message_id)}
    if change:
        await database.db.messages.update_one(where, change)
    found = await database.db.messages.find_one(where)
    if not found:
        raise HTTPException(404, "Message not found.")
    return found


@router.get("/messages")
async def list_messages():
    found = database.db.messages.find().sort("createdAt", -1).limit(500)
    return [message_view(m) async for m in found]


@router.post("/messages/{message_id}/read")
async def mark_read(message_id: str, read: bool = True):
    return message_view(await _message(message_id, {"$set": {"read": read}}))


@router.delete("/messages/{message_id}")
async def delete_message(message_id: str):
    message = await _message(message_id)
    await database.db.messages.delete_one({"_id": database.object_id(message_id)})
    files.delete(*message_files(message))
    return {"ok": True}
