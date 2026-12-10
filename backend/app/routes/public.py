"""Open to every visitor: settings, accessories, reviews, estimates, free times, contact form."""

import secrets
from datetime import date, timedelta
from pathlib import PurePosixPath
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, File, Header, HTTPException, Query, UploadFile

from app import bookings, database, files, mail, rules, schemas
from app.security import limit, token_hash
from app.shared import load_settings, notify_admin

router = APIRouter(tags=["website"])

Latitude = Annotated[float, Query(ge=-90, le=90)]
Longitude = Annotated[float, Query(ge=-180, le=180)]
Postcode = Annotated[str, Query(max_length=10)]


@router.get("/settings")
async def settings():
    result = await load_settings()
    # The technician's start location stays private.
    result["schedule"] = {
        k: result["schedule"][k] for k in ("dayStart", "dayEnd", "workDays", "timeOff")
    }
    return {**result, "maxDaysAhead": bookings.MAX_DAYS_AHEAD}


@router.get("/accessories")
async def accessories():
    """Items with no stock left are hidden."""
    query = {"$or": [{"stock": None}, {"stock": {"$gt": 0}}]}
    fields = ["name", "category", "price", "text", "group", "image"]
    found = database.db.accessories.find(query, fields).sort([("category", 1), ("name", 1)])
    return [{**database.out(a), "image": files.url(a.get("image"))} async for a in found]


@router.get("/reviews")
async def reviews():
    """Reviews customers left for their own completed orders. Only the first name is shown."""
    query = {"status": "completed", "review.hidden": False}
    fields = ["customer.name", "device", "type", "review"]
    count, stars, latest = 0, 0, []
    async for order in database.db.orders.find(query, fields).sort("review.at", -1):
        review, device = order["review"], order.get("device")
        count += 1
        stars += review["rating"]
        if len(latest) < 12:
            latest.append(
                {
                    "name": (order["customer"]["name"].split() or ["Customer"])[0],
                    "device": f"{device['brand']} {device['model']}"
                    if device and order["type"] == "repair"
                    else "",
                    "rating": review["rating"],
                    "text": review["text"],
                    "at": review["at"],
                }
            )
    average = round(stars / count, 1) if count else None
    return {"count": count, "average": average, "reviews": latest}


@router.post("/estimate")
async def estimate(data: schemas.Estimate):
    config = await load_settings()
    result = rules.estimate(config["prices"], data.device.to_doc(), data.issues, config)
    if not result:
        return {"min": None, "max": None, "text": None}
    return {**result, "text": rules.estimate_text(result)}


@router.post("/area-check")
async def area_check(data: schemas.AreaCheck):
    area = (await load_settings())["area"]
    point = data.location.to_doc() if data.location else None
    district = rules.listed_district(area, data.text)
    return {
        **rules.check_area(data.text),
        "service": rules.service_status(area, point, data.text),
        "callOutFee": district["fee"] if district else 0,
    }


def _slot(day: str, start: int, end: int, travel: int) -> dict:
    return {**rules.make_slot(day, start, end, travel), "label": rules.time_label(start)}


@router.get("/availability", dependencies=[limit("availability", 120, 60)])
async def availability(
    day: Annotated[date, Query(alias="date")],
    lat: Latitude,
    lon: Longitude,
    postcode: Postcode = "",
):
    config = await load_settings()
    point = {"lat": lat, "lon": lon}
    if rules.service_status(config["area"], point, postcode) == "out":
        return {
            "date": day,
            "closedReason": "We don’t cover this area yet.",
            "slots": [],
            "taken": [],
        }
    slots, taken = await bookings.day_times(day, point, config)
    return {
        "date": day,
        "closedReason": rules.closed_reason(config["schedule"], day),
        "slots": [_slot(day.isoformat(), *s) for s in slots],
        "taken": [
            {"start": rules.to_hhmm(start), "label": rules.time_label(start), "state": state}
            for start, state in taken
        ],
    }


@router.get("/availability/earliest", dependencies=[limit("earliest", 30, 60)])
async def earliest(lat: Latitude, lon: Longitude, postcode: Postcode = ""):
    """The first free time on each of the next days (up to 6 days)."""
    config = await load_settings()
    point = {"lat": lat, "lon": lon}
    if rules.service_status(config["area"], point, postcode) == "out":
        return []
    today = rules.london_now().date()
    found = []
    for offset in range(14):
        day = today + timedelta(days=offset)
        slots = await bookings.free_slots(day, point, config)
        if slots:
            found.append(_slot(day.isoformat(), *slots[0]))
        if len(found) == 6:
            break
    return found


@router.post("/contact", status_code=201, dependencies=[limit("contact", 5, 3600)])
async def contact(data: schemas.Contact, tasks: BackgroundTasks):
    """`id` and `uploadToken` let the sender add photos for 1 hour (header X-Upload-Token)."""
    if data.website:  # only robots fill in the hidden field
        return {"ok": True}
    upload_token = secrets.token_urlsafe(32)
    result = await database.db.messages.insert_one(
        {
            **data.to_doc(exclude={"website"}),
            "attachments": [],
            "uploadHash": token_hash(upload_token),
            "uploadUntil": rules.utcnow() + timedelta(hours=bookings.UPLOAD_HOURS),
            "read": False,
            "createdAt": rules.utcnow(),
        }
    )
    await notify_admin(
        "new_message",
        "New message",
        f"{data.name} · {data.message[:80]}",
        f"/admin?tab=messages&open={result.inserted_id}",
    )
    tasks.add_task(mail.new_contact, str(result.inserted_id), data)
    return {"ok": True, "id": str(result.inserted_id), "uploadToken": upload_token}


@router.post(
    "/contact/{message_id}/attachments", status_code=201, dependencies=[limit("upload", 30, 3600)]
)
async def contact_attachment(
    message_id: str,
    file: Annotated[UploadFile, File()],
    x_upload_token: Annotated[str, Header()],
):
    """Photo (max 5 MB) or video (max 50 MB), up to 5 per message."""
    where = {"_id": database.object_id(message_id)}
    message = await database.db.messages.find_one(where)
    if not (
        message
        and message.get("uploadHash") == token_hash(x_upload_token)
        and message["uploadUntil"] > rules.utcnow()
    ):
        raise HTTPException(404, "Message not found.")
    too_many = HTTPException(409, f"You can add up to {bookings.MAX_FILES} files.")
    if len(message["attachments"]) >= bookings.MAX_FILES:
        raise too_many
    name = PurePosixPath((file.filename or "file").replace("\\", "/")).name[:200] or "file"
    link, content_type, size = await files.save_upload(file, name)
    attachment = {"name": name, "type": content_type, "size": size, "url": link}
    # Added only while there is room, even if two uploads arrive together.
    added = await database.db.messages.update_one(
        {**where, f"attachments.{bookings.MAX_FILES - 1}": {"$exists": False}},
        {"$push": {"attachments": attachment}},
    )
    if not added.matched_count:
        files.delete(link)
        raise too_many
    return {**attachment, "url": files.url(link)}
