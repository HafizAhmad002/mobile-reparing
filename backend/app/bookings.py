"""Creating, finding and saving orders, and the technician's calendar."""

import re
import secrets
from datetime import date, timedelta
from pathlib import PurePosixPath

import httpx
from fastapi import HTTPException, UploadFile

from app import database, files, rules, schemas
from app.config import get_settings
from app.security import limiter, new_order_ref, token_hash
from app.shared import load_settings, notify_admin

MAX_DAYS_AHEAD = 60
MAX_FILES = 5
UPLOAD_HOURS = 1
PIN_MISMATCH_KM = 3  # a map pin this far from its postcode is flagged for the owner

# The only order fields a customer ever receives.
CUSTOMER_FIELDS = (
    "type source status createdAt customer device issues issueNote notes items location slot "
    "estimate price callOutFee paid paidAt quote warrantyOf cancelReason review"
).split()


def public_view(order: dict) -> dict:
    view = {"id": order["_id"], **{key: order.get(key) for key in CUSTOMER_FIELDS}}
    view["statusHistory"] = order["statusHistory"]
    view["messages"] = [{**m, "photo": files.url(m["photo"])} for m in order["messages"]]
    receipt = order.get("receipt")
    view["receipt"] = (
        {k: v for k, v in receipt.items() if k != "partsCost"} if receipt else None
    )
    view["attachments"] = _attachments(order)
    view["warrantyUntil"] = rules.warranty_until(order)
    view["canChange"] = rules.customer_can_change(order)
    return view


def admin_view(order: dict) -> dict:
    view = public_view(order)
    view["receipt"] = order.get("receipt")
    for key in ("manualCheck", "locationSource", "adminNote", "payMethod", "history",
                "reviewRequestedAt"):
        view[key] = order.get(key)
    view["canUndo"] = rules.can_undo(order)
    return view


def _attachments(order: dict) -> list[dict]:
    return [{**a, "url": files.url(a["url"])} for a in order["attachments"]]


# ---------------------------------------------------------------- read and save


async def get(ref: str, session=None) -> dict:
    order = await database.db.orders.find_one({"_id": ref.strip().upper()}, session=session)
    if not order:
        raise HTTPException(404, "Order not found.")
    return order


async def save(order: dict, session=None) -> dict:
    """Save the whole order. If someone else changed it meanwhile, ask to reload."""
    version = order["version"]
    order["version"] = version + 1
    result = await database.db.orders.replace_one(
        {"_id": order["_id"], "version": version}, order, session=session
    )
    if result.matched_count != 1:
        order["version"] = version
        raise HTTPException(409, "This was changed at the same moment. Please reload.")
    return order


def new_order(**fields) -> dict:
    """Every order has the same fields, so the rest of the code can rely on them."""
    return {
        "_id": new_order_ref(),
        "version": 1,
        "createdAt": rules.utcnow(),
        "type": "repair",
        "source": "website",
        "status": "new",
        "manualCheck": False,
        "location": None,
        "locationSource": None,
        "device": None,
        "issues": [],
        "issueNote": "",
        "notes": "",
        "adminNote": "",
        "items": None,
        "slot": None,
        "estimate": None,
        "price": None,
        "callOutFee": 0,
        "paid": False,
        "paidAt": None,
        "payMethod": None,
        "quote": None,
        "receipt": None,
        "warrantyOf": None,
        "cancelReason": None,
        "reviewRequestedAt": None,
        "review": None,  # what the customer thought, once it is completed
        "statusHistory": [],
        "history": [],
        "messages": [],
        "attachments": [],
        "techLocation": None,
        "stockTaken": {},
        "uploadHash": None,
        "uploadUntil": None,
        "userId": None,  # the customer account that made it (if they were logged in)
        **fields,
    }


def _phone_matches(order: dict, phone: str) -> bool:
    digits = re.sub(r"\D", "", phone)
    saved = order["customer"]["phone"]
    if len(digits) == 4:
        return re.sub(r"\D", "", saved).endswith(digits)
    return rules.same_phone(saved, phone)


async def lookup(ref: str, phone: str, ip: str) -> dict:
    """How a customer opens their order: reference + phone number.

    Wrong tries are limited per visitor AND per order, so the 4 digits can't be guessed.
    """
    ref = ref.replace(" ", "").upper()
    limits = [
        (f"lookup-ip:{ip}", 10, 900),
        (f"lookup-ref:{ref}", 8, 900),
        (f"lookup-day:{ref}", 25, 86_400),
    ]
    for key, times, seconds in limits:
        limiter.check(key, times, seconds)
    order = await database.db.orders.find_one({"_id": ref})
    if not order or not order["customer"]["phone"] or not _phone_matches(order, phone):
        for key, _, _ in limits:
            limiter.add(key)
        raise HTTPException(404, "We can’t find that booking. Check the reference and phone.")
    return order


# ---------------------------------------------------------------- photos and videos


async def add_attachment(order: dict, upload: UploadFile) -> dict:
    if len(order["attachments"]) >= MAX_FILES:
        raise HTTPException(409, f"You can add up to {MAX_FILES} files.")
    name = PurePosixPath((upload.filename or "file").replace("\\", "/")).name[:200] or "file"
    link, content_type, size = await files.save_upload(upload, name)
    attachment = {
        "id": len(order["attachments"]) + 1,
        "name": name,
        "type": content_type,
        "size": size,
        "url": link,
    }
    order["attachments"].append(attachment)
    try:
        await save(order)
    except BaseException:
        files.delete(link)  # don't leave a file that belongs to nothing
        raise
    return {**attachment, "url": files.url(link)}


# ---------------------------------------------------------------- calendar


async def visits_on(
    day: str, settings: dict, ignore: str | None = None, session=None, status: str | None = None
):
    query = {"type": "repair", "status": status or {"$ne": "cancelled"}, "slot.date": day}
    visits = []
    async for order in database.db.orders.find(query, {"slot": 1, "location": 1}, session=session):
        if order["_id"] != ignore:
            visits.append(
                rules.Visit(
                    rules.to_min(order["slot"]["start"]),
                    rules.to_min(order["slot"]["end"]),
                    order["location"] or settings["schedule"]["BASE"],
                )
            )
    return visits


async def free_slots(day: date, point: dict, settings: dict, ignore=None, session=None):
    now = rules.london_now()
    if day > now.date() + timedelta(days=MAX_DAYS_AHEAD):
        return []
    visits = await visits_on(day.isoformat(), settings, ignore, session)
    return rules.free_slots(settings["schedule"], visits, day, point, now)


async def day_times(day: date, point: dict, settings: dict):
    """(free, taken) times for the booking page."""
    now = rules.london_now()
    if day > now.date() + timedelta(days=MAX_DAYS_AHEAD):
        return [], []
    key = day.isoformat()
    visits = await visits_on(key, settings)
    repairing = await visits_on(key, settings, status="repairing")
    schedule = settings["schedule"]
    return (
        rules.free_slots(schedule, visits, day, point, now),
        rules.taken_slots(schedule, visits, repairing, day, point, now),
    )


async def lock_day(day: str, session) -> None:
    """Call inside a transaction BEFORE reading that day's visits.

    Two bookings for one day both write this document, so MongoDB makes the second one wait,
    run again, and see the first. Call `database.ensure("days", day)` before the transaction.
    """
    await database.db.days.update_one({"_id": day}, {"$inc": {"n": 1}}, session=session)


async def reserve(chosen: schemas.SlotChoice, point, settings, session, ignore=None) -> dict:
    """Check the customer's chosen time is still free and return it."""
    today = rules.london_now().date()
    if not today <= chosen.date <= today + timedelta(days=MAX_DAYS_AHEAD):
        raise HTTPException(422, f"Choose a day from today to {MAX_DAYS_AHEAD} days ahead.")
    day = chosen.date.isoformat()
    await lock_day(day, session)
    wanted = rules.to_min(chosen.start)
    for start, end, travel in await free_slots(chosen.date, point, settings, ignore, session):
        if start == wanted:
            return rules.make_slot(day, start, end, travel)
    raise HTTPException(409, "Sorry, that time is not available. Please choose another time.")


# ---------------------------------------------------------------- new orders


async def lookup_postcode(postcode: str) -> dict:
    """postcodes.io. "error" = unreachable: accept the booking and flag it for a check."""
    compact = re.sub(r"\s+", "", postcode)
    failed = {"status": "error", "postcode": "", "district": "", "point": None}
    if not get_settings().postcode_lookup or not compact.isalnum():
        return failed
    try:
        async with httpx.AsyncClient(timeout=5) as http:
            response = await http.get(f"https://api.postcodes.io/postcodes/{compact}")
        if response.status_code == 404:
            return {**failed, "status": "notfound"}
        response.raise_for_status()
        found = response.json()["result"]
        point = None
        if found.get("latitude") is not None:
            point = {"lat": found["latitude"], "lon": found["longitude"]}
        return {
            "status": "ok",
            "postcode": found["postcode"],
            "district": found.get("admin_district") or "",
            "point": point,
        }
    except (httpx.HTTPError, KeyError, TypeError, ValueError):
        return failed


async def postcode_at(point: dict) -> str:
    """The nearest postcode to a map pin (postcodes.io), or "" if there is none."""
    if not get_settings().postcode_lookup:
        return ""
    try:
        async with httpx.AsyncClient(timeout=5) as http:
            response = await http.get(
                "https://api.postcodes.io/postcodes", params={**point, "limit": 1}
            )
        response.raise_for_status()
        return response.json()["result"][0]["postcode"]
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError):
        return ""


async def _check_address(booking: schemas.RepairBooking, area: dict) -> dict:
    pin = booking.location.to_doc() if booking.location else None
    # The postcode is optional: without one, use the postcode at the map pin
    postcode = booking.customer.postcode or (await postcode_at(pin) if pin else "")
    if postcode and not rules.is_postcode(postcode):
        raise HTTPException(422, rules.POSTCODE_ERROR)
    found = await lookup_postcode(postcode)
    if found["status"] == "notfound":
        raise HTTPException(422, "We can’t find that postcode. Please check it.")

    point = pin or found["point"]
    if not point:
        raise HTTPException(422, "Please set your location on the map.")

    final = found["postcode"] or rules.normalise_postcode(postcode)
    # The pin AND the real postcode must both be covered, so moving the pin can't cheat.
    if any(
        rules.service_status(area, p, final) == "out" for p in (pin, found["point"]) if p
    ):
        raise HTTPException(422, "Sorry, we don’t cover this area yet.")

    far_apart = bool(
        pin and found["point"] and rules.distance_km(pin, found["point"]) > PIN_MISMATCH_KM
    )
    district = rules.listed_district(area, final)
    return {
        "point": point,
        "postcode": final,
        "district": found["district"],
        "manualCheck": found["status"] != "ok" or far_apart,
        "callOutFee": district["fee"] if district else 0,
        "source": (booking.location_source or "pin") if pin else "postcode",
    }


async def create_repair(booking: schemas.RepairBooking, by_admin=False, user_id: str | None = None):
    """Returns (order, upload token)."""
    settings = await load_settings()
    address = await _check_address(booking, settings["area"])
    device = booking.device.to_doc()
    upload_token = None if by_admin else secrets.token_urlsafe(32)
    await database.ensure("days", booking.slot.date.isoformat())

    async def work(session):
        slot = await reserve(booking.slot, address["point"], settings, session)
        order = new_order(
            source="phone" if by_admin else "website",
            status="confirmed" if by_admin else "new",
            customer={
                **booking.customer.to_doc(),
                "postcode": address["postcode"],
                "district": address["district"],
            },
            manualCheck=address["manualCheck"],
            location=address["point"],
            locationSource=address["source"],
            device=device,
            issues=booking.issues,
            issueNote=booking.issue_note,
            notes=booking.notes,
            slot=slot,
            userId=user_id,
            estimate=rules.estimate(settings["prices"], device, booking.issues, settings),
            callOutFee=address["callOutFee"],
            uploadHash=token_hash(upload_token) if upload_token else None,
            uploadUntil=rules.utcnow() + timedelta(hours=UPLOAD_HOURS) if upload_token else None,
        )
        if by_admin:
            order["history"].append(
                {"at": order["createdAt"], "by": "admin", "what": "Booked by phone / WhatsApp"}
            )
        await database.db.orders.insert_one(order, session=session)
        if not by_admin:
            await notify_admin(
                "new_order",
                "New booking",
                f"{order['customer']['name']} · {device['model']} · {booking.issues[0]}",
                f"/admin?tab=orders&open={order['_id']}",
                order["_id"],
                session,
            )
        return order

    return await database.transaction(work), upload_token


async def create_accessory_order(data: schemas.AccessoryOrder, user_id: str | None = None) -> dict:
    if data.customer.postcode and not rules.is_postcode(data.customer.postcode):
        raise HTTPException(422, rules.POSTCODE_ERROR)
    wanted: dict[str, int] = {}
    for line in data.items:
        wanted[line.id] = wanted.get(line.id, 0) + line.qty
    found = database.db.accessories.find({"_id": {"$in": list(wanted)}})
    catalog = {a["_id"]: a async for a in found}

    items = []
    for item_id, qty in wanted.items():
        accessory = catalog.get(item_id)
        if not accessory:
            raise HTTPException(422, "One of these items is no longer sold.")
        if accessory["stock"] is not None and qty > accessory["stock"]:
            raise HTTPException(
                409, f"Sorry, we only have {accessory['stock']} of “{accessory['name']}”."
            )
        items.append(
            {"id": item_id, "name": accessory["name"], "qty": qty, "price": accessory["price"]}
        )
    total = None
    if all(i["price"] is not None for i in items):
        total = round(sum(i["price"] * i["qty"] for i in items), 2)

    order = new_order(
        type="accessory",
        customer={
            **data.customer.to_doc(),
            "postcode": rules.normalise_postcode(data.customer.postcode),
            "district": "",
        },
        device=data.device.to_doc(),
        items=items,
        price=total,
        userId=user_id,
    )
    await database.db.orders.insert_one(order)
    await notify_admin(
        "new_order",
        "New accessory order",
        f"{order['customer']['name']} · {sum(wanted.values())} accessories",
        f"/admin?tab=orders&open={order['_id']}",
        order["_id"],
    )
    return order
