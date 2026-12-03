"""Business rules. These need no database."""

from datetime import UTC, date, datetime

from app import data, rules
from app.shared import PRICE_GROUPS, safe_cell

DAY = date(2030, 6, 3)
EARLIER = datetime(2030, 6, 1, 9, 0, tzinfo=rules.LONDON)
POINT = {"lat": 53.4167, "lon": -2.2306}


def device(brand, model, kind="phone"):
    return {"kind": kind, "brand": brand, "model": model}


def test_phone_numbers():
    assert rules.normalise_phone("07700 900123") == "+447700900123"
    assert rules.normalise_phone("0044 7700 900123") == "+447700900123"
    assert rules.normalise_phone("+92 300 1234567") == "+923001234567"
    assert rules.normalise_phone("03001234567") == "03001234567"
    assert rules.normalise_phone("abc") is None
    assert rules.same_phone("07700900123", "+447700900123")
    assert not rules.same_phone("", "")


def test_postcodes():
    assert rules.normalise_postcode("m206ag") == "M20 6AG"
    assert rules.is_postcode("SW1A 1AA")
    assert rules.district_of("m206ag") == "M20"
    assert rules.district_of("WA14") == "WA14"


def test_service_area():
    area = data.SERVICE_AREA
    assert rules.service_status(area, POINT, "M20 6AG") == "in"
    assert rules.service_status(area, {"lat": 53.8, "lon": -1.55}, "LS1 4AP") == "out"
    assert rules.service_status(area, None, "LS1 4AP") == "out"
    listed = {**area, "districts": [{"code": "LS1", "fee": 10}]}
    assert rules.service_status(listed, None, "LS1 4AP") == "in"


def test_estimates():
    iphone = rules.estimate(PRICE_GROUPS, device("Apple", "iPhone 13"), ["screen"])
    assert iphone == {"min": 55, "max": 55}
    samsung = rules.estimate(PRICE_GROUPS, device("Samsung", "Galaxy S22"), ["screen", "battery"])
    assert samsung == {"min": 189, "max": 189}
    pence = rules.estimate(PRICE_GROUPS, device("Apple", "iPhone 11"), ["screen", "battery"])
    assert rules.estimate_text(pence) == "£74.99"
    tablet = rules.estimate(PRICE_GROUPS, device("Apple", "iPad", "tablet"), ["screen"])
    assert tablet == {"min": 55, "max": 280, "plus": True}
    assert rules.estimate(PRICE_GROUPS, device("Apple", "iPad", "tablet"), ["speaker-mic"]) is None


def slots(visits=(), now=EARLIER, **changes):
    return rules.free_slots({**data.SCHEDULE, **changes}, list(visits), DAY, POINT, now)


def test_free_day_allows_for_travel_and_closing_time():
    found = slots()
    first_start, _, travel = found[0]
    assert first_start == 8 * 60 + travel
    assert found[-1][1] <= 17 * 60


def test_visits_block_travel_and_repair_time():
    taken = rules.Visit(12 * 60, 13 * 60, POINT)
    drive = rules.travel_minutes(POINT, POINT)
    for start, end, _ in slots([taken]):
        assert end + drive <= taken.start or start >= taken.end + drive


def test_closed_days_and_past_times():
    assert slots(workDays=[]) == []
    off = [{"id": "h", "start": "2030-06-01", "end": "2030-06-10", "reason": "Holiday"}]
    assert slots(timeOff=off) == []
    afternoon = datetime(2030, 6, 3, 14, 0, tzinfo=rules.LONDON)
    assert all(start >= 14 * 60 + 45 for start, _, _ in slots(now=afternoon))


def test_order_steps_and_warranty_dates():
    assert rules.can_move("new", "confirmed")
    assert rules.can_move("repairing", "cancelled")
    assert not rules.can_move("new", "completed")
    assert not rules.can_move("completed", "cancelled")
    assert not rules.can_move("cancelled", "new")
    end_of_august = datetime(2030, 8, 31, tzinfo=UTC)
    assert rules.add_months(end_of_august, 6).date() == date(2031, 2, 28)


def test_csv_cells_cannot_run_formulas():
    assert safe_cell("=HYPERLINK(1)") == "'=HYPERLINK(1)"
    assert safe_cell("@cmd") == "'@cmd"
    assert safe_cell("+447700900123") == "+447700900123"
