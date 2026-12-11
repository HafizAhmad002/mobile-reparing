"""Email: to the admin about new orders ("Email me for new orders" in Admin -> Settings), and to
the customer: a thank-you when they order, when the admin confirms their visit, and a thank-you
with the receipt and a review link when the job is completed.

Optional: nothing is sent until the SMTP settings are in `.env`.
"""

import logging
import re
import smtplib
import ssl
from datetime import date
from email.message import EmailMessage

from fastapi.concurrency import run_in_threadpool

from app import database, rules
from app.config import get_settings

log = logging.getLogger("uvicorn.error")


def ready() -> bool:
    config = get_settings()
    return bool(config.smtp_host and (config.mail_from or config.smtp_user))


def _send(to: str, subject: str, body: str) -> None:
    config = get_settings()
    message = EmailMessage()
    message["From"] = config.mail_from or config.smtp_user
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)
    secure = ssl.create_default_context()
    if config.smtp_port == 465:  # encrypted from the start
        server = smtplib.SMTP_SSL(config.smtp_host, config.smtp_port, timeout=20, context=secure)
    else:
        server = smtplib.SMTP(config.smtp_host, config.smtp_port, timeout=20)
    with server:
        if config.smtp_port != 465:
            server.starttls(context=secure)
        if config.smtp_user:
            server.login(config.smtp_user, config.smtp_password)
        server.send_message(message)


def _admin_address() -> str:
    config = get_settings()
    return (config.admin_url or config.frontend_url).rstrip("/")


def _text(order: dict) -> tuple[str, str]:
    person = order["customer"]
    if order["type"] == "accessory":
        kind = "accessory order"
        what = ", ".join(f"{i['qty']} x {i['name']}" for i in order["items"])
    else:
        kind = "warranty claim" if order["source"] == "warranty" else "booking"
        what = f"{order['device']['brand']} {order['device']['model']}"
    slot = order["slot"]
    lines = [
        f"Customer: {person['name']}",
        f"Phone: {person['phone']}",
        f"Postcode: {person['postcode']}",
        f"Order: {what}",
        f"Visit: {slot['date']}, {slot['time']}" if slot else "Visit: to be arranged",
    ]
    if order["source"] == "warranty":
        lines.append(f"Repair under warranty: {order['warrantyOf']}")
        if order.get("issueNote"):
            lines.append(f"What the customer says: {_one_line(order['issueNote'], 500)}")
    lines += ["", f"{_admin_address()}/admin?tab=orders&open={order['_id']}"]
    return f"New {kind} {order['_id']}", "\n".join(lines)


def _one_line(text: str, limit: int) -> str:
    return " ".join(str(text).split())[:limit]


_LOOKS_LIKE_LINK = re.compile(
    r"(?i)(https?:|www\.|\S+\.(com|net|org|ru|io|co|uk|info|xyz|top)\b|@)"
)


def plain(text: str, fallback: str = "") -> str:
    """Words a visitor typed, safe to repeat in an email: one line, no links."""
    text = " ".join(str(text).split())[:60]
    return fallback if not text or _LOOKS_LIKE_LINK.search(text) else text


def _hello(order: dict) -> str:
    return f"Hi {plain(order['customer']['name'], 'there')},"


def _link(order: dict) -> str:
    return f"{get_settings().frontend_url.rstrip('/')}/track/{order['_id']}"


def _long_day(day: date) -> str:
    return f"{day:%A} {day.day} {day:%B %Y}"


def _visit(slot: dict | None) -> str:
    if not slot:
        return "we will contact you to arrange a time"
    return f"{_long_day(date.fromisoformat(slot['date']))}, {slot['time']}"


def received_text(order: dict) -> tuple[str, str]:
    """The thank-you sent as soon as the customer places an order."""
    if order["type"] == "accessory":
        kind = "order"
        items = ", ".join(f"{i['qty']} x {i['name']}" for i in order["items"])
        about = [f"Items: {items}"]
        next_step = "We will contact you to confirm the price and delivery."
    else:
        kind = "warranty claim" if order["source"] == "warranty" else "booking"
        device = order["device"]
        about = (
            [f"Device: {plain(device['brand'] + ' ' + device['model'], 'your device')}"]
            if device
            else []
        )
        about.append(f"Visit: {_visit(order['slot'])}")
        next_step = "We will confirm your time and price shortly."
    lines = [
        _hello(order),
        "",
        f"Thank you for choosing FixZeno. We have received your {kind}.",
        "",
        f"Your tracking number: {order['_id']}",
        *about,
        "",
        "Track your repair here:",
        _link(order),
        "",
        next_step,
        "",
        "FixZeno",
    ]
    return f"Thank you for your {kind} ({order['_id']})", "\n".join(lines)


def confirmation_text(order: dict) -> tuple[str, str]:
    person, device = order["customer"], order["device"]
    claim = order["source"] == "warranty"
    lines = [
        _hello(order),
        "",
        (
            f"Your warranty claim {order['_id']} is accepted. There is no charge if the fault "
            "is covered by the warranty."
            if claim
            else f"Your repair booking {order['_id']} is confirmed."
        ),
        "",
        *(["Our technician will visit you at this time:"] if claim and order["slot"] else []),
        f"Visit: {_visit(order['slot'])}",
        f"Address: {', '.join(x for x in (person['address'], person['postcode']) if x)}",
    ]
    if device:
        lines.append(f"Device: {device['brand']} {device['model']}")
    lines += [
        "",
        "Follow your repair here:",
        _link(order),
        "",
        "If you need to change anything, just reply to this email.",
        "",
        "FixZeno",
    ]
    what = "warranty claim is accepted" if claim else "repair is confirmed"
    return f"Your {what} ({order['_id']})", "\n".join(lines)


PAYMENT_NAMES = {"cash": "Cash", "card": "Card", "bank": "Bank transfer", "unpaid": "Not paid yet"}


def completed_text(order: dict, google_review_link: str = "") -> tuple[str, str]:
    receipt = order["receipt"]
    note = receipt.get("thankYou") or "Thank you for choosing FixZeno. Your job is complete."
    lines = [
        _hello(order),
        "",
        note,
        "",
        f"Receipt: {receipt['number']}",
    ]
    discount = receipt.get("discount") or 0
    if discount:
        lines += [
            f"Price: \u00a3{order['price'] + discount:.2f}",
            f"Discount: -\u00a3{discount:.2f}",
        ]
    lines += [
        f"Final price: \u00a3{order['price']:.2f}",
        f"Payment: {PAYMENT_NAMES[receipt['payment']]}",
    ]
    until = rules.warranty_until(order)
    if until:
        months = receipt["warrantyMonths"]
        lines.append(
            f"Warranty: {months} month{'s' if months > 1 else ''}, until {_long_day(until)}"
        )
    lines += [
        "",
        "Your receipt and order:",
        _link(order),
        "",
        "How did we do? Please leave a review:",
        f"{_link(order)}?review=1",
    ]
    if google_review_link:
        lines += ["", "Or review us on Google:", google_review_link]
    lines += ["", "FixZeno"]
    return f"Thank you from FixZeno ({order['_id']})", "\n".join(lines)


def out_for_delivery_text(order: dict) -> tuple[str, str]:
    """Accessory orders: the parcel has left."""
    person = order["customer"]
    now = rules.london_now()
    when = rules.time_label(now.hour * 60 + now.minute)
    lines = [
        _hello(order),
        "",
        f"Your order {order['_id']} left us at {when} and is on its way to you.",
        f"Address: {', '.join(x for x in (person['address'], person['postcode']) if x)}",
        "",
        "Follow your order here:",
        _link(order),
        "",
        "FixZeno",
    ]
    return f"Your order is out for delivery ({order['_id']})", "\n".join(lines)


def will_email(order: dict) -> bool:
    return bool(order["customer"].get("email")) and ready()


async def _to_customer(order: dict, text: tuple[str, str]) -> str:
    """Returns what happened, for the admin:

    "sent", "failed", "off" (no SMTP settings yet) or "none" (the customer gave no email).
    """
    to = order["customer"].get("email")
    if not to:
        return "none"
    if not ready():
        return "off"
    try:
        await run_in_threadpool(_send, to, *text)
    except (OSError, smtplib.SMTPException) as error:
        log.warning("Customer email for %s was not sent: %s", order["_id"], type(error).__name__)
        return "failed"
    return "sent"


async def received(order: dict) -> None:
    """Runs after the customer has had their answer. A mail problem never affects the order."""
    await _to_customer(order, received_text(order))


async def confirmed(order: dict) -> str:
    return await _to_customer(order, confirmation_text(order))


async def out_for_delivery(order: dict) -> str:
    return await _to_customer(order, out_for_delivery_text(order))


async def completed(order: dict, google_review_link: str = "") -> str:
    return await _to_customer(order, completed_text(order, google_review_link))


async def _admin_recipients() -> list[str]:
    """Every admin who has not switched "Email me" off in Admin -> Settings, plus the business email
    saved in Admin -> Settings (the address the owner actually reads). No address twice."""
    found = []
    async for admin in database.db.users.find(
        {"role": "admin", "adminPrefs.emailOrders": {"$ne": False}}
    ):
        found.append(admin["email"])
    if not found:
        return []  # every admin switched the emails off
    saved = await database.db.config.find_one({"_id": "settings"}) or {}
    business = str(saved.get("business", {}).get("email", "")).strip()
    if business and "@" in business:
        found.append(business)
    unique: dict[str, str] = {}
    for address in found:
        unique.setdefault(address.lower(), address)
    return list(unique.values())


async def _to_admins(ref: str, subject: str, body: str) -> None:
    if not ready():
        return
    for address in await _admin_recipients():
        try:
            await run_in_threadpool(_send, address, subject, body)
        except (OSError, smtplib.SMTPException) as error:
            log.warning("Email about %s was not sent: %s", ref, type(error).__name__)


async def new_order(order: dict) -> None:
    """Runs after the customer has had their answer. A mail problem never affects the order."""
    await _to_admins(order["_id"], *_text(order))


async def new_message(order: dict, text: str) -> None:
    """A customer wrote on the tracking page: tell the admin by email too."""
    person = order["customer"]
    lines = [
        f"Customer: {person['name']}",
        f"Phone: {person['phone']}",
        f"Order: {order['_id']}",
        "",
        _one_line(text, 500) or "(a photo)",
        "",
        f"{_admin_address()}/admin?tab=orders&open={order['_id']}",
    ]
    await _to_admins(order["_id"], f"New message about {order['_id']}", "\n".join(lines))


async def new_contact(message_id: str, data) -> None:
    """Someone filled in the Contact form: tell the admin by email too."""
    lines = [
        f"From: {data.name}",
        f"Email or phone: {data.contact}",
        *([f"Phone: {data.phone}"] if data.phone else []),
        *([f"Phone model: {data.phone_model}"] if data.phone_model else []),
        f"Topic: {data.topic}",
        "",
        _one_line(data.message, 1000),
        "",
        f"{_admin_address()}/admin?tab=messages&open={message_id}",
    ]
    subject = f"New message from {_one_line(data.name, 60)}: {_one_line(data.topic, 60)}"
    await _to_admins(message_id, subject, "\n".join(lines))


def _reset_text(link: str) -> tuple[str, str]:
    body = "\n".join(
        [
            "Someone asked to reset the password for the FixZeno admin panel.",
            "",
            "Choose a new password here (the link works for 30 minutes, once):",
            link,
            "",
            "If this was not you, ignore this email: your password stays the same.",
        ]
    )
    return "Reset your FixZeno admin password", body


async def password_reset(to: str, link: str) -> bool:
    """The "Forgot password?" email. False when it could not be sent."""
    if not ready():
        return False
    try:
        await run_in_threadpool(_send, to, *_reset_text(link))
    except (OSError, smtplib.SMTPException) as error:
        log.warning("Password reset email was not sent: %s", type(error).__name__)
        return False
    return True


async def test_message(to: str) -> str:
    """For the "Send me a test email" button: "sent", "off", "login" or "failed" (no secrets)."""
    if not ready():
        return "off"
    try:
        body = "Email is working. New orders and messages arrive here."
        await run_in_threadpool(_send, to, "FixZeno test email", body)
    except smtplib.SMTPAuthenticationError:
        return "login"  # wrong user name or password
    except (OSError, smtplib.SMTPException) as error:
        log.warning("Test email was not sent: %s", type(error).__name__)
        return "failed"
    return "sent"
