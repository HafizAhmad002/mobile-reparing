"""Everything that happens to an order after it is created."""

from datetime import date, timedelta

from fastapi import HTTPException
from pymongo import ReturnDocument

from app import bookings, database, files, rules, schemas
from app.shared import load_settings, notify_admin


def _visit_text(slot: dict | None) -> str:
    if not slot:
        return "to be arranged"
    day = date.fromisoformat(slot["date"])
    return f"{day:%a} {day.day} {day:%b}, {slot['time']}"


def _log(order: dict, by: str, what: str, before: str = "", after: str = "") -> None:
    order["history"].append(
        {"at": rules.utcnow(), "by": by, "what": what, "from": before, "to": after}
    )


def _step(order: dict, status: str, by: str, note: str = "") -> None:
    order["statusHistory"].append(
        {"from": order["status"], "to": status, "at": rules.utcnow(), "by": by, "note": note}
    )
    order["status"] = status


async def _tell_admin(order, kind, title, body, session=None, tab="orders") -> None:
    ref = order["_id"]
    link = f"/admin?tab=orders&open={ref}" if tab == "orders" else f"/admin?tab={tab}"
    await notify_admin(kind, title, body, link, ref, session)


# ---------------------------------------------------------------- status


async def _take_from_stock(order: dict, session) -> None:
    taken = {}
    for item in order["items"] or []:
        accessory = await database.db.accessories.find_one({"_id": item["id"]}, session=session)
        if not accessory or accessory["stock"] is None:
            continue
        amount = min(accessory["stock"], item["qty"])
        left = accessory["stock"] - amount
        await database.db.accessories.update_one(
            {"_id": item["id"]}, {"$set": {"stock": left}}, session=session
        )
        taken[item["id"]] = amount
        if left <= accessory["low"]:
            hidden = " (hidden on the website)" if left == 0 else ""
            await notify_admin(
                "low_stock",
                "Out of stock" if left == 0 else "Low stock",
                f"{accessory['name']}: {left} left{hidden}",
                "/admin?tab=settings",
                session=session,
            )
    order["stockTaken"] = taken


async def change_status(ref: str, change: schemas.StatusChange) -> dict:
    if change.status == "cancelled" and not change.reason:
        raise HTTPException(422, "Choose a reason for cancelling.")
    if change.status == "completed" and not change.completion:
        raise HTTPException(422, "Enter the final price.")
    year = rules.london_now().year
    counter = f"receipt:{year}"
    await database.ensure("counters", counter)

    # One transaction: the status, receipt number and stock change together or not at all.
    async def work(session):
        order = await bookings.get(ref, session)
        if not rules.can_move(order["status"], change.status, order["type"]):
            raise HTTPException(409, f"Can’t go from “{order['status']}” to “{change.status}”.")
        now = rules.utcnow()
        if change.status == "cancelled":
            order["cancelReason"] = change.reason
        if change.status == "completed":
            done = change.completion
            row = await database.db.counters.find_one_and_update(
                {"_id": counter},
                {"$inc": {"n": 1}},
                return_document=ReturnDocument.AFTER,
                session=session,
            )
            order["price"] = done.price
            order["receipt"] = {
                "number": f"R-{year}-{row['n']:04d}",
                "issuedAt": now,
                "parts": done.parts,
                "partsCost": done.parts_cost,
                "payment": done.payment,
                "warrantyMonths": done.warranty_months,
                "notes": done.notes,
                "thankYou": done.thank_you,
                "discount": done.discount,
            }
            order["paid"] = done.payment != "unpaid"
            order["paidAt"] = now if order["paid"] else None
            order["payMethod"] = done.payment if order["paid"] else None
            if order["type"] == "accessory":
                await _take_from_stock(order, session)
        _step(order, change.status, "admin", change.reason)
        # Privacy: the technician's position is deleted as soon as the trip is over.
        if change.status != "on-the-way":
            order["techLocation"] = None
        return await bookings.save(order, session)

    return await database.transaction(work)


async def _require_fit(order: dict, day: str, start: int, settings: dict, session) -> int:
    """The admin's rule: any time that leaves room to drive between visits."""
    await bookings.lock_day(day, session)
    travel, reason = rules.fits_at(
        settings["schedule"],
        await bookings.visits_on(day, settings, order["_id"], session),
        date.fromisoformat(day),
        start,
        order["location"] or settings["schedule"]["BASE"],
    )
    if reason:
        raise HTTPException(409, reason)
    return travel


async def undo_status(ref: str) -> dict:
    settings = await load_settings()
    slot = (await bookings.get(ref))["slot"]
    if slot:
        await database.ensure("days", slot["date"])

    async def work(session):
        order = await bookings.get(ref, session)
        if not rules.can_undo(order):
            raise HTTPException(409, "This step can no longer be undone.")
        last = order["statusHistory"].pop()
        undone = order["status"]
        # Undoing a cancellation puts the visit back, so its time must still be free.
        if undone == "cancelled" and order["type"] == "repair" and order["slot"]:
            start = rules.to_min(order["slot"]["start"])
            await _require_fit(order, order["slot"]["date"], start, settings, session)
        if undone == "completed":
            for item_id, amount in order["stockTaken"].items():
                await database.db.accessories.update_one(
                    {"_id": item_id, "stock": {"$ne": None}},
                    {"$inc": {"stock": amount}},
                    session=session,
                )
            order.update(stockTaken={}, receipt=None, paid=False, paidAt=None, payMethod=None)
        if undone == "cancelled":
            order["cancelReason"] = None
        order["techLocation"] = None
        order["status"] = last["from"]
        _log(order, "admin", "Undid last status step", undone, last["from"])
        return await bookings.save(order, session)

    return await database.transaction(work)


async def update_order(order: dict, patch: schemas.OrderPatch) -> dict:
    sent = patch.model_fields_set
    if "price" in sent:
        order["price"] = patch.price
    if "admin_note" in sent:
        order["adminNote"] = patch.admin_note or ""
    if "pay_method" in sent:
        order["payMethod"] = patch.pay_method
    if patch.paid is not None:
        order["paid"] = patch.paid
        order["paidAt"] = (order["paidAt"] or rules.utcnow()) if patch.paid else None
        if patch.paid and not order["payMethod"]:
            order["payMethod"] = "cash"
    if patch.review_requested:
        order["reviewRequestedAt"] = rules.utcnow()
    if patch.review_hidden is not None and order.get("review"):
        order["review"]["hidden"] = patch.review_hidden
    return await bookings.save(order)


async def add_review(order: dict, review: schemas.CustomerReview) -> dict:
    """One review for each completed order. It shows on the website straight away."""
    if order["status"] != "completed":
        raise HTTPException(409, "You can leave a review once the job is completed.")
    if order.get("review"):
        raise HTTPException(409, "You have already left a review. Thank you!")
    order["review"] = {
        "rating": review.rating,
        "text": review.text,
        "at": rules.utcnow(),
        "hidden": False,
    }
    await bookings.save(order)
    await _tell_admin(
        order,
        "new_review",
        "New review",
        f"{order['customer']['name']} · {review.rating}/5 · {review.text[:80]}",
    )
    return order


# ---------------------------------------------------------------- moving and cancelling


async def admin_reschedule(ref: str, chosen: schemas.SlotChoice) -> dict:
    if chosen.date < rules.london_now().date():
        raise HTTPException(422, "Please choose a date from today onwards.")
    settings = await load_settings()
    day, start = chosen.date.isoformat(), rules.to_min(chosen.start)
    await database.ensure("days", day)

    async def work(session):
        order = await bookings.get(ref, session)
        if order["type"] != "repair" or order["status"] not in rules.OPEN_STATUSES:
            raise HTTPException(409, "This visit can no longer be moved.")
        travel = await _require_fit(order, day, start, settings, session)
        before = _visit_text(order["slot"])
        order["slot"] = rules.make_slot(
            day, start, start + settings["schedule"]["serviceMin"], travel
        )
        after = _visit_text(order["slot"])
        _log(order, "admin", "Rescheduled", before, after)
        return await bookings.save(order, session)

    return await database.transaction(work)


async def customer_reschedule(ref: str, chosen: schemas.SlotChoice) -> dict:
    settings = await load_settings()
    await database.ensure("days", chosen.date.isoformat())

    async def work(session):
        order = await bookings.get(ref, session)
        if not rules.customer_can_change(order):
            raise HTTPException(
                409, "It is too late to change this visit online. Please call or message us."
            )
        point = order["location"] or settings["schedule"]["BASE"]
        slot = await bookings.reserve(chosen, point, settings, session, ignore=order["_id"])
        before = _visit_text(order["slot"])
        order["slot"] = slot
        after = _visit_text(slot)
        _log(order, "customer", "Rescheduled", before, after)
        await bookings.save(order, session)
        await _tell_admin(
            order,
            "order_rescheduled",
            "Customer moved a visit",
            f"{order['customer']['name']} · {order['_id']} → {after}",
            session,
        )
        return order

    return await database.transaction(work)


async def customer_cancel(order: dict, reason: str) -> dict:
    if not rules.customer_can_change(order):
        raise HTTPException(409, "It is too late to cancel online. Please call or message us.")
    order["cancelReason"] = reason
    _step(order, "cancelled", "customer", reason)
    await bookings.save(order)
    await _tell_admin(
        order,
        "order_cancelled",
        "Customer cancelled",
        f"{order['customer']['name']} · {order['_id']} · {reason}",
    )
    return order


# ---------------------------------------------------------------- quotes and warranty


async def send_quote(order: dict, quote: schemas.Quote) -> dict:
    if order["type"] != "repair" or order["status"] not in rules.OPEN_STATUSES:
        raise HTTPException(409, "A new price can only be sent for an open repair.")
    order["quote"] = {
        "amount": quote.amount,
        "note": quote.note,
        "status": "pending",
        "sentAt": rules.utcnow(),
        "answeredAt": None,
    }
    price = f"£{quote.amount:g}"
    _log(order, "admin", "New quote sent", after=price)
    return await bookings.save(order)


async def answer_quote(order: dict, approve: bool) -> dict:
    quote = order["quote"]
    if not quote or quote["status"] != "pending" or order["status"] == "cancelled":
        raise HTTPException(409, "There is no price waiting for your answer.")
    quote.update(status="approved" if approve else "declined", answeredAt=rules.utcnow())
    if approve and order["status"] != "completed":
        order["price"] = quote["amount"]
    title = "Quote approved" if approve else "Quote declined"
    price = f"£{quote['amount']:g}"
    _log(order, "customer", title, after=price)
    await bookings.save(order)
    await _tell_admin(
        order,
        "quote_approved" if approve else "quote_declined",
        title,
        f"{order['customer']['name']} · {order['_id']} · {price}",
    )
    return order


async def claim_warranty(ref: str, text: str) -> dict:
    """A free follow-up visit linked to the original repair."""

    async def work(session):
        original = await bookings.get(ref, session)
        until = rules.warranty_until(original)
        if original["type"] != "repair" or original["status"] != "completed":
            raise HTTPException(409, "Warranty claims are for completed repairs.")
        if not until or until + timedelta(days=1) < rules.utcnow():
            raise HTTPException(409, "The warranty for this repair has ended. Please contact us.")
        # Saving the original makes two claims at once collide, so only one gets through.
        await bookings.save(original, session)
        open_claim = await database.db.orders.find_one(
            {"warrantyOf": ref, "status": {"$in": rules.OPEN_STATUSES}}, session=session
        )
        if open_claim:
            raise HTTPException(409, f"A warranty claim is already open ({open_claim['_id']}).")
        claim = bookings.new_order(
            source="warranty",
            warrantyOf=ref,
            price=0,
            issueNote=text,
            **{
                key: original[key]
                for key in ("customer", "location", "device", "issues")
            },
        )
        await database.db.orders.insert_one(claim, session=session)
        await _tell_admin(
            claim,
            "warranty_claim",
            "Warranty claim",
            f"{claim['customer']['name']} · {ref} · {text[:80]}",
            session,
            tab="warranty",
        )
        return claim

    return await database.transaction(work)


# ---------------------------------------------------------------- chat and live location


async def add_message(order: dict, sender: str, message: schemas.ChatMessage) -> dict:
    if len(order["messages"]) >= 200:
        raise HTTPException(409, "This conversation is full. Please call or WhatsApp us.")
    photo = await files.save_picture(message.photo)
    order["messages"].append(
        {
            "id": f"OM-{len(order['messages']) + 1}",
            "from": sender,
            "text": message.text,
            "photo": photo,
            "at": rules.utcnow(),
            "readAt": None,
        }
    )
    try:
        await bookings.save(order)
    except BaseException:
        files.delete(photo)
        raise
    if sender == "customer":
        preview = message.text[:100] or "Photo"
        await _tell_admin(
            order,
            "new_message",
            f"Message about {order['_id']}",
            f"{order['customer']['name']} · {preview}",
        )
    return order


async def mark_messages_read(order: dict, reader: str) -> dict:
    unread = [m for m in order["messages"] if m["from"] != reader and not m["readAt"]]
    if not unread:
        return order
    for message in unread:
        message["readAt"] = rules.utcnow()
    return await bookings.save(order)


async def set_location(ref: str, location: dict | None) -> None:
    """Writes only this field, so frequent location updates don't clash with other edits."""
    query = {"_id": ref.upper()}
    if location:
        query["status"] = "on-the-way"
    result = await database.db.orders.update_one(query, {"$set": {"techLocation": location}})
    if location and not result.matched_count:
        raise HTTPException(409, "Location is only shared while you are on the way.")


def live_location(order: dict) -> dict:
    """The technician's position and a rough arrival time, only while on the way."""
    technician = order["techLocation"] if order["status"] == "on-the-way" else None
    result = {"technician": technician, "etaMinutes": None, "distanceKm": None}
    if technician and order["location"]:
        km = rules.distance_km(technician, order["location"])
        # Straight line x 1.4 for roads, at 30 km/h.
        result["distanceKm"] = round(km, 1)
        result["etaMinutes"] = max(1, round(km * 1.4 / 30 * 60))
    return result
