"""Email to the admin about new orders ("Email me for new orders" in Admin -> Settings).

Optional: nothing is sent until the SMTP settings are in `.env`.
"""

import logging
import smtplib
import ssl
from email.message import EmailMessage

from fastapi.concurrency import run_in_threadpool

from app import database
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
        "",
        f"{get_settings().frontend_url.rstrip('/')}/admin?tab=orders&open={order['_id']}",
    ]
    return f"New {kind} {order['_id']}", "\n".join(lines)


async def new_order(order: dict) -> None:
    """Runs after the customer has had their answer. A mail problem never affects the order."""
    if not ready():
        return
    subject, body = _text(order)
    async for admin in database.db.users.find({"role": "admin", "adminPrefs.emailOrders": True}):
        try:
            await run_in_threadpool(_send, admin["email"], subject, body)
        except (OSError, smtplib.SMTPException) as error:
            log.warning("Email about %s was not sent: %s", order["_id"], type(error).__name__)
