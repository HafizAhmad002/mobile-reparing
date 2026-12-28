"""Business rules with no database: UK formats, service area, prices, free times, order steps.

They follow the website's own code (frontend/src/lib). Times of day are minutes after
midnight, UK time (9:30am = 570).
"""

import re
from calendar import monthrange
from datetime import UTC, date, datetime, time, timedelta
from math import asin, ceil, cos, radians, sin, sqrt
from typing import NamedTuple
from zoneinfo import ZoneInfo

from app import data

LONDON = ZoneInfo("Europe/London")


def utcnow() -> datetime:
    return datetime.now(UTC)


def london_now() -> datetime:
    return datetime.now(LONDON)


def london_day(moment: datetime) -> date:
    return moment.astimezone(LONDON).date()


def london_datetime(day: date, minutes: int) -> datetime:
    return datetime.combine(day, time(minutes // 60, minutes % 60), tzinfo=LONDON)


# ---------------------------------------------------------------- phones and postcodes

_PHONE_CHARS = re.compile(r"^\+?[\d\s().-]+$")
_POSTCODE = re.compile(
    r"^(GIR ?0AA|[A-PR-UWYZ][A-HK-Y]?\d[A-Z\d]? ?\d[ABD-HJLNP-UW-Z]{2})$", re.IGNORECASE
)
PHONE_ERROR = "Please enter a valid phone number, e.g. 07700 900123 or +92 300 1234567."
POSTCODE_ERROR = "Please enter a full UK postcode, e.g. M60 2LA."


def normalise_phone(value: str | None) -> str | None:
    raw = (value or "").strip()
    if not raw or not _PHONE_CHARS.match(raw):
        return None
    digits = re.sub(r"\D", "", raw)
    if not 7 <= len(digits) <= 15:
        return None
    international = raw.startswith("+") or digits.startswith("00")
    if not raw.startswith("+") and digits.startswith("00"):
        digits = digits[2:]
    if international:
        uk = digits[2:] if digits.startswith("44") else None
    else:
        uk = digits[1:] if digits.startswith("0") else None
    if uk:
        landline = r"[1238]\d{8,9}" if international else r"[128]\d{8,9}"
        if re.fullmatch(r"7\d{9}", uk) or re.fullmatch(landline, uk):
            return f"+44{uk}"
    return f"+{digits}" if international else digits


def same_phone(a: str | None, b: str | None) -> bool:
    first = normalise_phone(a) or re.sub(r"\D", "", a or "")
    second = normalise_phone(b) or re.sub(r"\D", "", b or "")
    return bool(first) and first == second


def is_postcode(value: str | None) -> bool:
    return bool(_POSTCODE.match((value or "").strip()))


def normalise_postcode(value: str | None) -> str:
    """ "m602la" -> "M60 2LA" """
    compact = re.sub(r"\s+", "", value or "").upper()
    return f"{compact[:-3]} {compact[-3:]}" if len(compact) > 3 else compact


def district_of(postcode: str | None) -> str:
    """ "M20 6AG" -> "M20" """
    full = normalise_postcode(postcode)
    if is_postcode(full):
        return full.split(" ")[0]
    return re.sub(r"\s+", "", postcode or "").upper()


# ---------------------------------------------------------------- service area


def distance_km(a: dict, b: dict) -> float:
    h = (
        sin(radians(b["lat"] - a["lat"]) / 2) ** 2
        + cos(radians(a["lat"]))
        * cos(radians(b["lat"]))
        * sin(radians(b["lon"] - a["lon"]) / 2) ** 2
    )
    return 12742 * asin(sqrt(h))


def listed_district(area: dict, postcode: str) -> dict | None:
    district = district_of(postcode)
    return next((d for d in area.get("districts", []) if d["code"].upper() == district), None)


def check_area(text: str) -> dict:
    value = (text or "").strip().lower()
    if not value:
        return {"status": "none"}
    exact = next((a for a in data.AREAS if a.lower() == value), None)
    if exact:
        return {"status": "yes", "area": exact}
    if re.fullmatch(r"m\d{1,2}(\s*\d[a-z]{2})?", value):
        return {"status": "yes", "area": value.upper()}
    if re.match(r"(sk|ol|wa|bl)\d", value):
        return {"status": "maybe"}
    if len(value) >= 3:
        partial = next((a for a in data.AREAS if value in a.lower() or a.lower() in value), None)
        if partial:
            return {"status": "yes", "area": partial}
    return {"status": "none"}


def service_status(area: dict, point: dict | None, postcode: str = "") -> str:
    """Returns "in", "out" or "unknown"."""
    if listed_district(area, postcode):
        return "in"  # districts added in Settings are always covered
    if point:
        return "in" if distance_km(point, area) <= area["radiusKm"] else "out"
    if is_postcode(postcode):
        return "in" if re.match(r"(m|sk|ol|wa|bl)\d", district_of(postcode).lower()) else "out"
    return "in" if check_area(postcode)["status"] in ("yes", "maybe") else "unknown"


# ---------------------------------------------------------------- price estimate


def _has_price(row: dict) -> bool:
    return bool(row.get("free")) or any(row.get(k) is not None for k in ("fixed", "from", "min"))


def _of_brand(row: dict, brand: str) -> bool:
    return brand in (b.lower() for b in row.get("brands", []))


_MONEY_KEYS = ("fixed", "min", "max", "from")


def _with_offer(row: dict, service: dict, today: str) -> dict:
    """A service's price after its discount (until its last day) and its extra charge."""
    row = dict(row)
    discount = service.get("discount")
    if discount and not (discount.get("until") and discount["until"] < today):
        for key in _MONEY_KEYS:
            if row.get(key) is not None:
                percent = discount["type"] == "percent"
                cut = row[key] * discount["value"] / 100 if percent else discount["value"]
                row[key] = round(max(0, row[key] - cut), 2)
    extra = (service.get("extra") or {}).get("amount")
    if extra:
        if row.get("free"):
            row = {"fixed": extra}
        else:
            for key in _MONEY_KEYS:
                if row.get(key) is not None:
                    row[key] = round(row[key] + extra, 2)
    return row


def _service_row(service: dict, kind: str, brand: str, model: str) -> dict | None:
    """What a custom service costs on this device, or None when it isn't offered for it."""
    if not service.get("active", True):
        return None
    own = next(
        (
            m
            for m in service.get("models", [])
            if m["kind"] == kind
            and m["brand"].strip().lower() == brand
            and m["model"].strip().lower() == model
        ),
        None,
    )
    if service.get("onlyModels") and not own:
        return None
    own_fee = own and own.get("fee") is not None
    base = {"fixed": own["fee"]} if own_fee else dict(service.get("price", {}))
    return _with_offer(base, service, london_now().date().isoformat())


def _custom_price(custom: dict | None, kind: str, brand: str, model: str, issue: str):
    """(found, row): the owner's own price for this repair on this model, or a custom service.

    `found` is False when nothing of the owner's applies and the price list should be used.
    """
    if not custom:
        return False, None
    if issue.startswith("svc-"):
        service = next((s for s in custom.get("services", []) if s["id"] == issue), None)
        row = _service_row(service, kind, brand, model) if service else None
        return True, row if row and _has_price(row) else None
    own = custom.get("modelPrices", {}).get(f"{kind}|{brand}|{model}|{issue}".lower())
    if own is None:
        return False, None
    return True, own if _has_price(own) and not own.get("hidden") else None


def _price_row(
    prices: dict, kind: str, brand: str, model: str, issue: str, custom: dict | None = None
) -> dict | None:
    """The price-list row for one repair on one device, or None when it has to be quoted.

    The same steps as frontend/src/lib/pricing.js.
    """
    if issue == "unsure":
        return {"free": True}
    found, row = _custom_price(custom, kind, brand.strip().lower(), model.strip().lower(), issue)
    if found:
        return row
    extra = next((r for r in prices["extras"] if r["id"] == issue), None)
    if extra:
        return extra

    def usable(row: dict) -> bool:
        return row.get("issue") == issue and not row.get("hidden")

    if kind != "phone":  # tablets: one price per repair, whatever the model
        return next((r for r in prices["tablet"] if usable(r) and _has_price(r)), None)
    if issue == "water-damage":  # phones are checked for free
        return {"free": True}

    brand, model = brand.strip().lower(), model.strip().lower()
    # When the spreadsheet prices this repair for this brand, only the customer's model counts
    listed = [
        row
        for group in data.PHONE_GROUPS
        for row in prices[group]
        if "models" in row and row.get("issue") == issue and _of_brand(row, brand)
    ]
    if listed:
        return next(
            (r for r in listed if usable(r) and model in (m.lower() for m in r["models"])), None
        )
    rows = prices["iphone" if brand == "apple" else "android"]
    return next(
        (
            r
            for r in rows
            if "models" not in r and usable(r) and ("brands" not in r or _of_brand(r, brand))
        ),
        None,
    )


def _amount(row: dict, key: str) -> float:
    if row.get("free"):
        return 0
    return next((row[k] for k in (key, "fixed", "from") if row.get(k) is not None), 0)


def estimate(
    prices: dict, device: dict, issues: list[str], custom: dict | None = None
) -> dict | None:
    """{"min", "max"} (and "plus" for "£280+"), or None when no problem has a listed price.

    `custom`: the settings, for the owner's own model prices and services."""
    rows = [
        row
        for issue in issues
        if (
            row := _price_row(
                prices, device["kind"], device["brand"], device["model"], issue, custom
            )
        )
    ]
    if not rows:
        return None
    result = {key: round(sum(_amount(r, key) for r in rows), 2) for key in ("min", "max")}
    return {**result, "plus": True} if any(r.get("plus") for r in rows) else result


def _money(amount: float) -> str:
    return f"£{amount:.0f}" if amount == int(amount) else f"£{amount:.2f}"


def estimate_text(result: dict) -> str:
    low, high = result["min"], result["max"]
    if high == 0:
        return "FREE"
    more = "+" if result.get("plus") else ""
    return f"{_money(low)}{more}" if low == high else f"{_money(low)} – {_money(high)}{more}"


# ---------------------------------------------------------------- free times (one technician)


class Visit(NamedTuple):
    start: int
    end: int
    location: dict


def to_min(hhmm: str) -> int:
    hours, minutes = hhmm.split(":")
    return int(hours) * 60 + int(minutes)


def to_hhmm(minutes: int) -> str:
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def time_label(minutes: int) -> str:
    hours, mins = divmod(minutes % 1440, 60)  # 24:00 (the end of the day) reads "12:00am"
    return f"{(hours + 11) % 12 + 1}:{mins:02d}{'am' if hours < 12 else 'pm'}"


def make_slot(day: str, start: int, end: int, travel: int) -> dict:
    """The visit time as saved on an order."""
    return {
        "date": day,
        "start": to_hhmm(start),
        "end": to_hhmm(end),
        "time": f"{time_label(start)} – {time_label(end)}",
        "travelMin": travel,
    }


def travel_minutes(a: dict, b: dict) -> int:
    """Estimated driving minutes plus parking, rounded up to 5."""
    drive = distance_km(a, b) * data.TRAVEL["roadFactor"] / data.TRAVEL["speedKmh"] * 60
    return ceil((drive + data.TRAVEL["parkMin"]) / 5) * 5


def _round_up(value: int, step: int) -> int:
    return ceil(value / step) * step


def closed_reason(schedule: dict, day: date) -> str | None:
    if day.isoweekday() % 7 not in schedule["workDays"]:  # 0 = Sunday
        return "We are closed on that day."
    key = day.isoformat()
    for off in schedule.get("timeOff", []):
        if off["start"] <= key <= off["end"]:
            return f"That day is blocked ({off.get('reason') or 'time off'})."
    return None


def free_slots(schedule: dict, visits: list[Visit], day: date, point: dict, now: datetime):
    """Times a new customer at `point` can book: [(start, end, travel)]. `now` is UK time."""
    if day < now.date() or closed_reason(schedule, day):
        return []
    service, step, base = schedule["serviceMin"], schedule["stepMin"], schedule["BASE"]
    day_start, day_end = to_min(schedule["dayStart"]), to_min(schedule["dayEnd"])
    not_before = now.hour * 60 + now.minute + schedule["leadMin"] if day == now.date() else 0

    slots = []
    previous_end, previous_location = day_start, base
    for following in [*sorted(visits), None]:
        travel_in = travel_minutes(previous_location, point)
        latest = day_end - service
        if following:
            onward = travel_minutes(point, following.location)
            latest = min(latest, following.start - onward - service)
        first = _round_up(max(previous_end + travel_in, not_before), 5)
        if first <= latest:
            starts = [first, *range(_round_up(first + 10, step), latest + 1, step)]
            slots.extend((start, start + service, travel_in) for start in starts)
        if following:
            previous_end, previous_location = following.end, following.location
    return slots


def taken_slots(
    schedule: dict,
    visits: list[Visit],
    repairing: list[Visit],
    day: date,
    point: dict,
    now: datetime,
):
    """Times that would be free on an empty day but are not: [(start, state)].

    state is "repairing" when the technician is working on a repair at that time, else "occupied".
    Nothing about the other customer is given away.
    """
    free = {start for start, _, _ in free_slots(schedule, visits, day, point, now)}
    return [
        (
            start,
            "repairing"
            if any(r.start < end + travel and r.end + travel > start for r in repairing)
            else "occupied",
        )
        for start, end, travel in free_slots(schedule, [], day, point, now)
        if start not in free
    ]


def fits_at(schedule: dict, visits: list[Visit], day: date, start: int, point: dict):
    """For the admin moving a visit. Returns (travel minutes, None) or (None, reason)."""
    reason = closed_reason(schedule, day)
    if reason:
        return None, reason
    service, base = schedule["serviceMin"], schedule["BASE"]
    if start < to_min(schedule["dayStart"]) or start + service > to_min(schedule["dayEnd"]):
        return None, "That is outside working hours."
    previous = max((v for v in visits if v.start <= start), default=None, key=lambda v: v.start)
    following = min((v for v in visits if v.start > start), default=None, key=lambda v: v.start)
    previous_end = previous.end if previous else to_min(schedule["dayStart"])
    travel_in = travel_minutes(previous.location if previous else base, point)
    if previous_end + travel_in > start:
        if previous:
            return None, "Not enough time to get there after the visit before it."
        return None, "Not enough time to drive there from the start of the day."
    if following:
        if start + service + travel_minutes(point, following.location) > following.start:
            return None, "It would make you late for the next visit."
    return travel_in, None


# ---------------------------------------------------------------- order steps

FLOW = ["new", "confirmed", "on-the-way", "repairing", "completed"]
# Accessories are delivered, not repaired: no "repairing" step
ACCESSORY_FLOW = ["new", "confirmed", "on-the-way", "completed"]
OPEN_STATUSES = FLOW[:-1]
UNDO_MINUTES = 10
CHANGE_LIMIT_HOURS = 2


def flow_for(order_type: str) -> list[str]:
    return ACCESSORY_FLOW if order_type == "accessory" else FLOW


def can_move(from_status: str, to_status: str, order_type: str = "repair") -> bool:
    if to_status == "cancelled":
        return from_status in OPEN_STATUSES
    flow = flow_for(order_type)
    if from_status not in flow[:-1]:
        return False
    return to_status == flow[flow.index(from_status) + 1]


def customer_can_change(order: dict) -> bool:
    """Customers may move or cancel a visit until 2 hours before it."""
    slot = order.get("slot")
    if order["status"] not in ("new", "confirmed") or not slot:
        return False
    start = london_datetime(date.fromisoformat(slot["date"]), to_min(slot["start"]))
    return start - utcnow() > timedelta(hours=CHANGE_LIMIT_HOURS)


def can_undo(order: dict) -> bool:
    """Only the admin's last step, and only for a few minutes."""
    history = order["statusHistory"]
    if not history:
        return False
    last = history[-1]
    return (
        last["by"] == "admin"
        and last["to"] == order["status"]
        and utcnow() - last["at"] < timedelta(minutes=UNDO_MINUTES)
    )


def add_months(moment: datetime, months: int) -> datetime:
    years, month_index = divmod(moment.month - 1 + months, 12)
    year, month = moment.year + years, month_index + 1
    return moment.replace(year=year, month=month, day=min(moment.day, monthrange(year, month)[1]))


def warranty_until(order: dict) -> datetime | None:
    receipt = order.get("receipt")
    if not receipt or not receipt.get("warrantyMonths"):
        return None
    return add_months(receipt["issuedAt"], receipt["warrantyMonths"])
