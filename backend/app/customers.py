"""The admin's customer list: everyone who has booked, grouped by phone number."""

import re
from uuid import uuid4

from fastapi import HTTPException

from app import database, files, rules, schemas
from app.shared import message_files


def _phone_key(phone: str) -> str:
    return rules.normalise_phone(phone) or phone


async def _grouped() -> list[tuple[dict, list[dict]]]:
    """Every customer with their orders, newest first. Fine up to a few thousand orders."""
    fields = ["customer", "createdAt", "status", "price", "source"]
    orders = await database.db.orders.find({}, fields).sort("createdAt", -1).to_list()

    groups: dict[str, tuple[dict, list[dict]]] = {}
    for order in orders:
        person = order["customer"]
        phone = _phone_key(person["phone"]) if person["phone"] else ""
        key = f"g:{phone or order['_id']}"
        if key not in groups:  # the newest order gives the current name and address
            info = {
                "id": key,
                "source": order["source"],
                **{k: person[k] for k in ("name", "email", "phone", "address", "postcode")},
            }
            groups[key] = (info, [])
        groups[key][0]["createdAt"] = order["createdAt"]  # ends as the first booking
        groups[key][1].append(order)
    return list(groups.values())


async def listing(search: str = "") -> list[dict]:
    extras = {m["_id"]: m async for m in database.db.customers.find()}
    needle = search.strip().lower()
    result = []
    for info, orders in await _grouped():
        text = " ".join(info[k] for k in ("name", "email", "phone", "postcode")).lower()
        if needle and needle not in text:
            continue
        extra = extras.get(info["id"], {})
        completed = [o for o in orders if o["status"] == "completed"]
        result.append(
            {
                **info,
                "orderIds": [o["_id"] for o in orders],
                "orderCount": len(orders),
                "completed": len(completed),
                "spent": round(sum(o["price"] or 0 for o in completed), 2),
                "lastOrder": orders[0]["createdAt"],
                "tags": extra.get("tags", []),
                "notes": extra.get("notes", []),
                "followUps": extra.get("followUps", []),
                "followUpDate": extra.get("followUpDate"),
                "lastContactedAt": extra.get("lastContactedAt"),
                "seen": extra.get("seen", False),
            }
        )
    return sorted(result, key=lambda c: c["createdAt"], reverse=True)


async def _find(key: str) -> tuple[dict, list[dict]]:
    for group in await _grouped():
        if group[0]["id"] == key:
            return group
    raise HTTPException(404, "Customer not found.")


async def _update(key: str, change: dict) -> None:
    """Admin-only extras are one document per customer."""
    await _find(key)
    await database.db.customers.update_one({"_id": key}, change, upsert=True)


async def update_meta(data: schemas.CustomerMeta) -> None:
    sent = data.to_doc(exclude={"id"}, exclude_unset=True)
    # null clears the follow-up date; for the others it means "no change".
    sent = {k: v for k, v in sent.items() if v is not None or k == "followUpDate"}
    if sent:
        await _update(data.id, {"$set": sent})


async def add_note(data: schemas.CustomerNote, author: str) -> dict:
    note = {
        "id": uuid4().hex,
        "text": data.text,
        "author": author,
        "at": rules.utcnow(),
        "editedAt": None,
    }
    await _update(data.id, {"$push": {"notes": {"$each": [note], "$position": 0}}})
    return note


async def edit_note(note_id: str, text: str) -> None:
    result = await database.db.customers.update_one(
        {"notes.id": note_id},
        {"$set": {"notes.$.text": text, "notes.$.editedAt": rules.utcnow()}},
    )
    if not result.matched_count:
        raise HTTPException(404, "Note not found.")


async def delete_note(note_id: str) -> None:
    result = await database.db.customers.update_one(
        {"notes.id": note_id}, {"$pull": {"notes": {"id": note_id}}}
    )
    if not result.matched_count:
        raise HTTPException(404, "Note not found.")


async def log_follow_up(data: schemas.FollowUp) -> None:
    now = rules.utcnow()
    entry = {"id": uuid4().hex, "at": now, **data.to_doc(exclude={"id"})}
    await _update(
        data.id,
        {
            "$push": {"followUps": {"$each": [entry], "$position": 0}},
            "$set": {"lastContactedAt": now, "followUpDate": None},
        },
    )


async def erase(key: str) -> None:
    """UK GDPR erasure. Order numbers and prices stay for the accounts; personal data goes."""
    db = database.db
    info, mine = await _find(key)
    refs = [o["_id"] for o in mine]
    links = []
    async for order in db.orders.find({"_id": {"$in": refs}}):
        links += files.of_order(order)
        change = {
            "customer": {
                "name": "Deleted customer",
                "phone": "",
                "email": "",
                "address": "",
                "postcode": order["customer"]["postcode"].split(" ")[0],
                "district": "",
            },
            "location": None,
            "techLocation": None,
            "issueNote": "",
            "notes": "",
            "adminNote": "",
            "messages": [],
            "attachments": [],
            "uploadHash": None,
            "statusHistory": [{**step, "note": ""} for step in order["statusHistory"]],
        }
        if order["quote"]:
            change["quote"] = {**order["quote"], "note": ""}
        if order["receipt"]:
            change["receipt"] = {**order["receipt"], "notes": "", "thankYou": ""}
        if order.get("review"):
            change["review"] = None
        await db.orders.update_one(
            {"_id": order["_id"]}, {"$set": change, "$inc": {"version": 1}}
        )

    # Messages sent with their email or phone, including ones sent without logging in.
    ids = []
    async for message in db.messages.find():
        if (
            (info["email"] and message["contact"].lower() == info["email"])
            or (info["phone"] and rules.same_phone(message["contact"], info["phone"]))
            or (info["phone"] and rules.same_phone(message["phone"], info["phone"]))
        ):
            ids.append(message["_id"])
            links += message_files(message)
    await db.messages.delete_many({"_id": {"$in": ids}})

    # Notifications contain names, so remove the ones about this person.
    about = [
        {"orderRef": {"$in": refs}},
        # Follow-up reminders keep the customer id (email or phone) in a hidden field.
        {"dedupeKey": {"$regex": "^" + re.escape(f"follow-up:{key}:")}},
    ]
    about += [{"link": f"/admin?tab=messages&open={i}"} for i in ids]
    if info["name"]:
        about.append({"type": "new_message", "body": {"$regex": "^" + re.escape(info["name"])}})
    if info["email"]:
        about.append({"body": {"$regex": re.escape(info["email"])}})
    await db.notifications.delete_many({"$or": about})

    await db.customers.delete_one({"_id": key})
    files.delete(*links)
