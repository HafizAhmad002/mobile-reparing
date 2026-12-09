"""Placing orders, and what a customer can do with one (proven with reference + phone)."""

from datetime import date
from typing import Annotated

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Header,
    HTTPException,
    Query,
    Request,
    Response,
    UploadFile,
)

from app import bookings, mail, rules, schemas, workflow
from app.config import get_settings
from app.security import OptionalUser, client_ip, limit, token_hash
from app.shared import load_settings

router = APIRouter(prefix="/orders", tags=["orders"])
order_limit = limit("new-order", 10, 3600)


async def _order_for_phone(ref: str, request: Request, phone: str | None) -> dict:
    if not phone:
        raise HTTPException(401, "Send the phone number used for this booking.")
    return await bookings.lookup(ref, phone, client_ip(request))


async def customer_order(
    ref: str, request: Request, x_order_phone: Annotated[str | None, Header()] = None
) -> dict:
    """The phone number of the booking, or its last 4 digits, in the X-Order-Phone header."""
    return await _order_for_phone(ref, request, x_order_phone)


CustomerOrder = Annotated[dict, Depends(customer_order)]


@router.post("/repairs", status_code=201, dependencies=[order_limit])
async def book_repair(data: schemas.RepairBooking, tasks: BackgroundTasks, user: OptionalUser):
    """`uploadToken` lets a guest add photos for 1 hour (header X-Upload-Token).
    Logged-in customers get the order added to their account."""
    order, upload_token = await bookings.create_repair(
        data, user_id=str(user["_id"]) if user else None
    )
    tasks.add_task(mail.new_order, order)
    tasks.add_task(mail.received, order)
    return {
        "order": bookings.public_view(order),
        "uploadToken": upload_token,
        "emailing": mail.will_email(order),
    }


@router.post("/accessories", status_code=201, dependencies=[order_limit])
async def order_accessories(
    data: schemas.AccessoryOrder, tasks: BackgroundTasks, user: OptionalUser
):
    order = await bookings.create_accessory_order(data, user_id=str(user["_id"]) if user else None)
    tasks.add_task(mail.new_order, order)
    tasks.add_task(mail.received, order)
    return {"order": bookings.public_view(order), "emailing": mail.will_email(order)}


async def _tracking(order: dict) -> dict:
    business = (await load_settings())["business"]
    return {
        "order": bookings.public_view(order),
        **workflow.live_location(order),
        "techName": business["techName"],
        "techPhoto": business["techPhoto"],
    }


@router.post("/lookup")
async def look_up(data: schemas.Lookup, request: Request):
    """Open an order from the Track page."""
    return await _tracking(await bookings.lookup(data.ref, data.phone, client_ip(request)))


@router.get("/{ref}")
async def track(order: CustomerOrder):
    """Ask again every few seconds while the technician is on the way."""
    return await _tracking(order)


def _ics_text(text: str) -> str:
    text = text.replace("\\", "\\\\").replace("\r", "").replace("\n", "\\n")
    return text.replace(";", "\\;").replace(",", "\\,")


@router.get("/{ref}/calendar.ics")
async def calendar(order: CustomerOrder):
    slot = order["slot"]
    if not slot:
        raise HTTPException(404, "This order has no visit time.")

    def at(hhmm: str) -> str:
        return f"{slot['date'].replace('-', '')}T{hhmm.replace(':', '')}00"

    ref = order["_id"]
    person = order["customer"]
    address = ", ".join(x for x in (person["address"], person["postcode"]) if x)
    link = f"{get_settings().frontend_url.rstrip('/')}/track/{ref}"
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//FixZeno//Booking//EN",
        "BEGIN:VEVENT",
        f"UID:{ref}@fixzeno",
        f"DTSTAMP:{rules.utcnow():%Y%m%dT%H%M%S}Z",
        f"DTSTART;TZID=Europe/London:{at(slot['start'])}",
        f"DTEND;TZID=Europe/London:{at(slot['end'])}",
        f"SUMMARY:FixZeno phone repair ({ref})",
        f"LOCATION:{_ics_text(address)}",
        f"DESCRIPTION:{_ics_text(f'Track your repair: {link}')}",
        "END:VEVENT",
        "END:VCALENDAR",
    ]
    return Response(
        "\r\n".join(lines),
        media_type="text/calendar",
        headers={"Content-Disposition": f'attachment; filename="fixzeno-{ref}.ics"'},
    )


@router.get("/{ref}/availability", dependencies=[limit("availability", 120, 60)])
async def reschedule_times(order: CustomerOrder, day: Annotated[date, Query(alias="date")]):
    """Free times for moving this visit. The visit's own current time counts as free."""
    settings = await load_settings()
    point = order["location"] or settings["schedule"]["BASE"]
    slots = await bookings.free_slots(day, point, settings, ignore=order["_id"])
    return {
        "date": day,
        "closedReason": rules.closed_reason(settings["schedule"], day),
        "slots": [
            {**rules.make_slot(day.isoformat(), *s), "label": rules.time_label(s[0])}
            for s in slots
        ],
    }


@router.post("/{ref}/reschedule")
async def reschedule(data: schemas.SlotChoice, order: CustomerOrder):
    return bookings.public_view(await workflow.customer_reschedule(order["_id"], data))


@router.post("/{ref}/cancel")
async def cancel(data: schemas.Reason, order: CustomerOrder):
    return bookings.public_view(await workflow.customer_cancel(order, data.reason))


@router.post("/{ref}/quote-answer")
async def quote_answer(data: schemas.QuoteAnswer, order: CustomerOrder):
    return bookings.public_view(await workflow.answer_quote(order, data.approve))


@router.post("/{ref}/warranty-claim", status_code=201, dependencies=[order_limit])
async def warranty_claim(
    data: schemas.WarrantyClaim, order: CustomerOrder, tasks: BackgroundTasks
):
    """Returns the new free follow-up order."""
    claim = await workflow.claim_warranty(order["_id"], data.text)
    tasks.add_task(mail.new_order, claim)
    tasks.add_task(mail.received, claim)
    return bookings.public_view(claim)


@router.post("/{ref}/review", status_code=201, dependencies=[limit("review", 10, 3600)])
async def review(data: schemas.CustomerReview, order: CustomerOrder):
    return bookings.public_view(await workflow.add_review(order, data))


@router.post("/{ref}/messages", status_code=201, dependencies=[limit("chat", 30, 600)])
async def send_message(data: schemas.ChatMessage, order: CustomerOrder, tasks: BackgroundTasks):
    saved = await workflow.add_message(order, "customer", data)
    tasks.add_task(mail.new_message, saved, data.text)
    return bookings.public_view(saved)


@router.post("/{ref}/messages/read")
async def read_messages(order: CustomerOrder):
    return bookings.public_view(await workflow.mark_messages_read(order, "customer"))


@router.post("/{ref}/attachments", status_code=201, dependencies=[limit("upload", 30, 3600)])
async def add_attachment(
    ref: str,
    request: Request,
    file: Annotated[UploadFile, File()],
    x_upload_token: Annotated[str | None, Header()] = None,
    x_order_phone: Annotated[str | None, Header()] = None,
):
    """Photo (max 5 MB) or video (max 50 MB), up to 5 per order."""
    order = None
    if x_upload_token:
        found = await bookings.get(ref)
        if (
            found["uploadHash"] == token_hash(x_upload_token)
            and found["uploadUntil"] > rules.utcnow()
        ):
            order = found
    order = order or await _order_for_phone(ref, request, x_order_phone)
    return await bookings.add_attachment(order, file)
