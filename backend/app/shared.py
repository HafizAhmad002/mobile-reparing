"""Things used by several parts: business settings, notifications and CSV files."""

import csv
import io
import re
from copy import deepcopy

from fastapi import HTTPException
from fastapi.responses import Response

from app import data, database, files
from app.rules import utcnow
from app.schemas import SettingsChange

PRICE_GROUPS = {
    **data.PHONE_GROUPS,
    "tablet": data.TABLET_ROWS,
    "extras": data.EXTRA_ROWS,
}


def message_view(message: dict) -> dict:
    """A contact message for the admin: full file links, no upload secrets."""
    result = database.out(message)
    result.pop("uploadHash", None)
    result.pop("uploadUntil", None)
    result["attachments"] = [
        {**a, "url": files.url(a["url"])} for a in message.get("attachments", [])
    ]
    return result


def message_files(message: dict) -> list[str]:
    return [a["url"] for a in message.get("attachments", [])]


def _business(saved: dict) -> dict:
    business = {**data.BUSINESS, **saved.get("business", {})}
    business["techPhoto"] = files.url(business["techPhoto"])
    return business


async def _saved_tech_photo() -> str:
    saved = await database.db.config.find_one({"_id": "settings"}) or {}
    return saved.get("business", {}).get("techPhoto", "")


async def load_settings() -> dict:
    """Built-in defaults plus what the owner saved in Admin -> Settings."""
    saved = await database.db.config.find_one({"_id": "settings"}) or {}
    prices = deepcopy(PRICE_GROUPS)
    changes = saved.get("prices", {})
    for rows in prices.values():
        for row in rows:
            if row["id"] in changes:
                for field in data.PRICE_FIELDS:
                    row.pop(field, None)
                row.update(changes[row["id"]])
    return {
        "schedule": {**deepcopy(data.SCHEDULE), **saved.get("schedule", {})},
        "area": {**deepcopy(data.SERVICE_AREA), **saved.get("area", {})},
        "business": _business(saved),
        "prices": prices,
        # prices for one repair on one model, and the services the owner added
        "modelPrices": saved.get("modelPrices", {}),
        "services": saved.get("services", []),
        # every service name ever saved, so old orders still show the name of a deleted service
        "serviceNames": saved.get("serviceNames", {}),
    }


async def save_settings(change: SettingsChange) -> dict:
    update = {
        name: getattr(change, name).to_doc()
        for name in ("schedule", "area", "business")
        if getattr(change, name) is not None
    }
    if change.prices is not None:
        known = {row["id"] for rows in PRICE_GROUPS.values() for row in rows}
        if set(change.prices) - known:
            raise HTTPException(422, "Unknown price row.")
        update["prices"] = {k: v.to_doc(exclude_none=True) for k, v in change.prices.items()}
    if change.model_prices is not None:
        update["modelPrices"] = {
            key.lower(): value.to_doc(exclude_none=True)
            for key, value in change.model_prices.items()
        }
    if change.services is not None:
        update["services"] = [s.to_doc(exclude_none=True) for s in change.services]
        saved = await database.db.config.find_one({"_id": "settings"}) or {}
        update["serviceNames"] = {
            **saved.get("serviceNames", {}),
            **{s.id: s.name for s in change.services},
        }
    old_photo = await _saved_tech_photo()
    if "business" in update:
        link = await files.save_picture(update["business"]["techPhoto"], old_photo)
        update["business"]["techPhoto"] = link or ""
    if update:
        await database.db.config.update_one({"_id": "settings"}, {"$set": update}, upsert=True)
    if "business" in update and update["business"]["techPhoto"] != old_photo:
        files.delete(old_photo)
    return await load_settings()


async def reset_settings() -> dict:
    old_photo = await _saved_tech_photo()
    await database.db.config.delete_one({"_id": "settings"})
    files.delete(old_photo)
    return await load_settings()


# ---------------------------------------------------------------- notifications


async def notify_admin(kind, title, body, link, order_ref=None, session=None) -> None:
    await database.db.notifications.insert_one(
        {
            "type": kind,
            "title": title,
            "body": body[:500],
            "link": link,
            "orderRef": order_ref,
            "read": False,
            "createdAt": utcnow(),
        },
        session=session,
    )


# ---------------------------------------------------------------- CSV files


def safe_cell(value) -> str:
    """Stop spreadsheet programs running text typed by a customer as a formula."""
    text = "" if value is None else str(value)
    if not text or text[0] not in "=+-@\t\r":
        return text
    # Phone numbers like +447700900123 are harmless and stay as they are.
    return text if re.fullmatch(r"[+-][\d ]+", text) else f"'{text}"


def csv_file(filename: str, header: list[str], rows: list[list]) -> Response:
    output = io.StringIO()
    writer = csv.writer(output, quoting=csv.QUOTE_ALL, lineterminator="\r\n")
    writer.writerow(header)
    writer.writerows([safe_cell(v) for v in row] for row in rows)
    return Response(
        output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
