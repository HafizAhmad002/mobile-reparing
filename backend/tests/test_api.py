import asyncio
import base64
import re
import time
from datetime import date, timedelta

import httpx
from conftest import (
    ADMIN,
    PHONE,
    bearer,
    book,
    booking,
    stored_files,
    tomorrow,
)
from fastapi.testclient import TestClient

from app import admins, database, mail, main
from app.config import get_settings
from app.main import app

API = "/api"
GUEST = {"X-Order-Phone": "0123"}
JPEG = b"\xff\xd8\xff\xe0" + b"0" * 100
PICTURE = "data:image/jpeg;base64," + base64.b64encode(JPEG).decode()
DONE = {"price": 85, "partsCost": 30, "payment": "card", "warrantyMonths": 6}


def move(client, admin, ref, status, **extra):
    response = client.post(
        f"{API}/admin/orders/{ref}/status", json={"status": status, **extra}, headers=admin
    )
    assert response.status_code == 200, response.text
    return response.json()


def finish(client, admin, ref, accessory=False):
    steps = ("confirmed", "on-the-way") if accessory else ("confirmed", "on-the-way", "repairing")
    for status in steps:
        move(client, admin, ref, status)
    return move(client, admin, ref, "completed", completion=DONE)


def race(client, requests):
    """Send several requests at the same moment. Returns the sorted status codes."""

    async def send():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as many:
            return await asyncio.gather(
                *(many.post(url, json=body, headers=headers) for url, body, headers in requests)
            )

    return sorted(r.status_code for r in client.portal.call(send))


def test_prices_follow_the_price_list(client):
    def price(brand, model, issue, kind="phone"):
        body = {"device": {"kind": kind, "brand": brand, "model": model}, "issues": [issue]}
        return client.post(f"{API}/estimate", json=body).json()["text"]

    # the client's spreadsheets: one price per model
    assert price("Apple", "iPhone SE (2020)", "screen") == "£29.99"
    assert price("Apple", "iphone 13", "back-glass") == "£55"
    assert price("Samsung", "Galaxy A52", "screen") == "£120"
    assert price("Samsung", "Galaxy A52 5G", "screen") == "£89"
    # a brand with its own list: a model that isn't on it is quoted, not guessed
    assert price("Samsung", "Galaxy Note 8", "screen") is None
    assert price("Apple", "iPhone 18 Pro", "battery") is None
    # repairs and brands the spreadsheets don't list keep their earlier prices
    assert price("Apple", "iPhone 13", "camera") == "£30 – £60"
    assert price("Vivo", "V50", "battery") == "£22 – £35"
    assert price("Samsung", "Galaxy S24", "back-glass") == "£20 – £45"
    assert price("Apple", "iPhone 13", "water-damage") == "FREE"
    # tablets: one estimate per repair
    assert price("Apple iPad", "iPad Air (2022)", "screen", "tablet") == "£55 – £280+"
    assert price("Samsung Galaxy Tab", "Galaxy Tab S9", "water-damage", "tablet") == "£25 – £75"
    assert price("Apple iPad", "iPad Air (2022)", "speaker-mic", "tablet") is None


def test_server_works_before_the_database_does(mongo, monkeypatch):
    real, tries = database.connect, []

    async def blocked_at_first():
        tries.append(1)
        if len(tries) < 3:
            raise database.DatabaseSetupError("DATABASE NOT CONNECTED\nAdd your IP address.")
        await real()

    monkeypatch.setattr(database, "connect", blocked_at_first)
    monkeypatch.setattr(main, "RETRY_SECONDS", 0.2)
    with TestClient(app) as client:
        early = client.get(f"{API}/settings")
        assert early.status_code == 503 and "database" in early.json()["detail"]
        assert "Network Access" in client.post(f"{API}/auth/login", json=ADMIN).json()["detail"]
        assert client.get("/health").json()["problem"].endswith("Add your IP address.")
        for _ in range(50):  # it keeps trying, with no restart
            if database.ready:
                break
            time.sleep(0.1)
        assert client.get(f"{API}/settings").status_code == 200


def test_health_and_public_information(client):
    assert client.get("/health").json() == {"status": "ok"}
    settings = client.get(f"{API}/settings").json()
    assert "BASE" not in settings["schedule"]  # the technician's start point stays private
    assert len(client.get(f"{API}/accessories").json()) == 12


def test_booking_is_priced_by_the_server(client):
    order = book(client, price=1, status="completed")["order"]
    assert order["status"] == "new" and order["price"] is None
    assert order["estimate"] == {"min": 55, "max": 55}
    assert order["customer"]["phone"] == "+447700900123"
    for private in ("adminNote", "version", "techLocation", "uploadHash"):
        assert private not in order


def test_booking_validation(client):
    bad = booking()
    bad["customer"]["phone"] = "hello"
    response = client.post(f"{API}/orders/repairs", json=bad)
    assert response.status_code == 422
    assert "customer.phone" in response.json()["fields"]
    far = booking(location={"lat": 53.8, "lon": -1.55})
    assert client.post(f"{API}/orders/repairs", json=far).status_code == 422
    past = booking(day=tomorrow(-1))
    assert client.post(f"{API}/orders/repairs", json=past).status_code == 422


def test_the_same_time_cannot_be_booked_twice(client):
    book(client)
    assert client.post(f"{API}/orders/repairs", json=booking()).status_code == 409


def test_simultaneous_bookings_give_one_winner(client):
    same = [(f"{API}/orders/repairs", booking(), {})] * 6
    assert race(client, same) == [201, 409, 409, 409, 409, 409]


def test_simultaneous_completion_happens_once(client, admin):
    ref = book(client)["order"]["id"]
    for status in ("confirmed", "on-the-way", "repairing"):
        move(client, admin, ref, status)
    url = f"{API}/admin/orders/{ref}/status"
    body = {"status": "completed", "completion": DONE}
    assert race(client, [(url, body, admin)] * 4) == [200, 409, 409, 409]
    # The failed tries must not use up receipt numbers.
    second = book(client, start="14:00")["order"]["id"]
    assert finish(client, admin, second)["receipt"]["number"].endswith("-0002")


def test_availability_leaves_out_booked_times(client):
    params = {"date": tomorrow(), "lat": 53.4167, "lon": -2.2306}

    def starts():
        found = client.get(f"{API}/availability", params=params).json()
        return [s["start"] for s in found["slots"]]

    assert "10:00" in starts()
    book(client)
    assert "10:00" not in starts()
    assert client.get(f"{API}/availability/earliest", params=params).json()


def test_guest_tracking_needs_only_the_booking_reference(client):
    ref = book(client)["order"]["id"]
    assert client.get(f"{API}/orders/{ref}").status_code == 200  # no phone digits needed
    assert client.get(f"{API}/orders/FP-NOTREAL").status_code == 404
    found = client.post(f"{API}/orders/lookup", json={"ref": ref.lower()})
    assert found.json()["order"]["id"] == ref
    spaced = client.post(f"{API}/orders/lookup", json={"ref": f" {ref[:3]} {ref[3:]} "})
    assert spaced.json()["order"]["id"] == ref


def test_guessing_booking_references_is_blocked(client):
    ref = book(client)["order"]["id"]
    codes = [client.get(f"{API}/orders/FP-WRONG{n:02d}").status_code for n in range(12)]
    assert codes[-1] == 429
    assert client.get(f"{API}/orders/{ref}").status_code == 429  # the guesser is stopped


def test_admin_routes_are_protected(client):
    for path in ("orders", "customers", "messages", "notifications", "settings"):
        assert client.get(f"{API}/admin/{path}").status_code == 401, path
    forged = {"Authorization": "Bearer not-a-real-token"}
    assert client.get(f"{API}/admin/orders", headers=forged).status_code == 401


def test_admin_login_and_lockout(client, admin, mongo):
    right = client.post(f"{API}/auth/login", json=ADMIN)
    assert right.status_code == 200 and "passwordHash" not in right.text
    assert client.get(f"{API}/auth/me", headers=admin).json()["email"] == ADMIN["email"]
    # An account that is not an admin can log in, but never reaches the admin routes.
    mongo["fixpoint_test"]["users"].update_one({}, {"$set": {"role": "customer"}})
    assert client.post(f"{API}/auth/login", json=ADMIN).status_code == 200
    assert client.get(f"{API}/admin/orders", headers=admin).status_code == 401
    wrong = {"email": ADMIN["email"], "password": "secret-typed-wrong"}
    codes = [client.post(f"{API}/auth/login", json=wrong).status_code for _ in range(6)]
    assert codes[-1] == 429


def test_admin_from_env_is_created_once(client, monkeypatch):
    config = get_settings()
    monkeypatch.setattr(config, "admin_email", "Boss@Example.com")
    monkeypatch.setattr(config, "admin_password", "first-password-1")
    client.portal.call(admins.create_first_admin)

    def login(password):
        body = {"email": "boss@example.com", "password": password}
        return client.post(f"{API}/auth/login", json=body).status_code

    assert login("first-password-1") == 200
    # A restart with a different value never changes an existing admin's password.
    monkeypatch.setattr(config, "admin_password", "second-password-2")
    client.portal.call(admins.create_first_admin)
    assert login("first-password-1") == 200 and login("second-password-2") == 401


def test_short_admin_password_is_not_accepted(client, mongo, monkeypatch):
    config = get_settings()
    monkeypatch.setattr(config, "admin_email", "boss@example.com")
    monkeypatch.setattr(config, "admin_password", "short")
    client.portal.call(admins.create_first_admin)
    assert mongo["fixpoint_test"]["users"].count_documents({}) == 0


def test_contact_details_are_saved_and_public(client, admin):
    business = {
        "techName": "Ali", "warrantyMonths": 3, "phone": "07700 900123",
        "whatsapp": "+92 300 1234567", "email": "Shop@Example.com", "hours": "Mon-Sat 9-6",
    }
    url = f"{API}/admin/settings"
    assert client.put(url, json={"business": business}, headers=admin).status_code == 200
    shown = client.get(f"{API}/settings").json()["business"]
    assert shown["phone"] == "+447700900123" and shown["whatsapp"] == "+923001234567"
    assert shown["email"] == "shop@example.com" and shown["hours"] == "Mon-Sat 9-6"
    for field, bad in (("phone", "call me"), ("email", "nope"), ("whatsapp", "x")):
        body = {"business": {**business, field: bad}}
        assert client.put(url, json=body, headers=admin).status_code == 422, field


class FakeSMTP:
    sent: list = []
    broken = False

    def __init__(self, *args, **kwargs):
        if FakeSMTP.broken:
            raise OSError("no connection")

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def starttls(self, **kwargs):
        pass

    def login(self, *args):
        pass

    def send_message(self, message):
        FakeSMTP.sent.append(message)


def test_email_for_new_orders(client, admin, monkeypatch):
    FakeSMTP.sent, FakeSMTP.broken = [], False
    monkeypatch.setattr(mail.smtplib, "SMTP", FakeSMTP)
    prefs = f"{API}/admin/preferences"
    assert client.get(prefs, headers=admin).json()["emailReady"] is False

    config = get_settings()
    monkeypatch.setattr(config, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(config, "smtp_user", "robot@example.com")
    first = book(client, start="09:00")
    assert first["emailing"]
    # The admin is emailed unless they switched it off
    assert sorted(m["To"] for m in FakeSMTP.sent) == [ADMIN["email"], "sam@example.com"]
    assert client.get(prefs, headers=admin).json()["emailOrders"] is True

    off = client.put(prefs, json={"emailOrders": False}, headers=admin).json()
    assert off["emailOrders"] is False and off["emailReady"]
    FakeSMTP.sent = []
    book(client, start="11:00")
    assert [m["To"] for m in FakeSMTP.sent] == ["sam@example.com"]  # the switch is off

    client.put(prefs, json={"emailOrders": True}, headers=admin)
    FakeSMTP.sent = []
    ref = book(client, start="13:00")["order"]["id"]
    assert sorted(m["To"] for m in FakeSMTP.sent) == [ADMIN["email"], "sam@example.com"]
    message = next(m for m in FakeSMTP.sent if m["To"] == ADMIN["email"])
    assert message["To"] == ADMIN["email"] and ref in message["Subject"]
    assert "Sam Taylor" in message.get_content()

    # A customer's message reaches the admin's inbox by email too
    FakeSMTP.sent = []
    note = {"text": "Please ring the top bell"}
    wrote = client.post(f"{API}/orders/{ref}/messages", json=note, headers=GUEST)
    assert wrote.status_code == 201
    assert [m["To"] for m in FakeSMTP.sent] == [ADMIN["email"]]
    alert = FakeSMTP.sent[0]
    assert "Please ring the top bell" in alert.get_content() and ref in alert["Subject"]

    # The "Send me a test email" button
    test = client.post(f"{prefs}/test-email", headers=admin)
    assert test.json() == {"result": "sent"} and FakeSMTP.sent[-1]["To"] == ADMIN["email"]

    FakeSMTP.broken = True  # a mail problem must never stop a booking
    book(client, start="16:00")
    assert client.post(f"{prefs}/test-email", headers=admin).json() == {"result": "failed"}


def test_business_email_and_contact_form_reach_the_owner_by_email(client, admin, monkeypatch):
    FakeSMTP.sent, FakeSMTP.broken = [], False
    monkeypatch.setattr(mail.smtplib, "SMTP", FakeSMTP)
    config = get_settings()
    monkeypatch.setattr(config, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(config, "smtp_user", "robot@example.com")
    business = {"techName": "Ali", "warrantyMonths": 3, "email": "Owner@Shop.example.com"}
    saved = client.put(f"{API}/admin/settings", json={"business": business}, headers=admin)
    assert saved.status_code == 200

    # A new order: the admin login and the business email both get it
    book(client, start="09:00")
    owners = sorted(m["To"] for m in FakeSMTP.sent)
    assert owners == sorted([ADMIN["email"], "owner@shop.example.com", "sam@example.com"])

    # The Contact form: both get it, with what the person wrote
    FakeSMTP.sent = []
    form = {
        "name": "Kim", "contact": "kim@example.com", "topic": "Screen",
        "message": "Do you fix a Pixel 8?",
    }
    assert client.post(f"{API}/contact", json=form).status_code == 201
    got = sorted(m["To"] for m in FakeSMTP.sent)
    assert got == sorted([ADMIN["email"], "owner@shop.example.com"])
    first = FakeSMTP.sent[0]
    assert "Do you fix a Pixel 8?" in first.get_content() and "Kim" in first["Subject"]

    # Every admin switched the emails off: nothing is sent to the business email either
    client.put(f"{API}/admin/preferences", json={"emailOrders": False}, headers=admin)
    FakeSMTP.sent = []
    assert client.post(f"{API}/contact", json=form).status_code == 201
    assert FakeSMTP.sent == []
    client.delete(f"{API}/admin/settings", headers=admin)


def test_completing_sends_a_thank_you_and_asks_for_a_review(client, admin, monkeypatch):
    FakeSMTP.sent, FakeSMTP.broken = [], False
    monkeypatch.setattr(mail.smtplib, "SMTP", FakeSMTP)
    ref = book(client)["order"]["id"]
    for status in ("confirmed", "on-the-way", "repairing"):
        move(client, admin, ref, status)
    review = f"{API}/orders/{ref}/review"
    assert client.post(review, json={"rating": 5}, headers=GUEST).status_code == 409  # too early

    config = get_settings()
    monkeypatch.setattr(config, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(config, "smtp_user", "robot@example.com")
    discounted = {**DONE, "price": 80, "discount": 5, "thankYou": "Cheers Sam!"}  # £85 less £5
    done = move(client, admin, ref, "completed", completion=discounted)
    assert done["emailStatus"] == "sent" and done["receipt"]["thankYou"] == "Cheers Sam!"
    assert done["price"] == 80 and done["receipt"]["discount"] == 5
    text = FakeSMTP.sent[-1].get_content()
    assert "Cheers Sam!" in text and "6 months" in text
    assert "Price: £85.00" in text and "Discount: -£5.00" in text and "Final price: £80.00" in text
    assert f"/track/{ref}?review=1" in text

    assert client.get(f"{API}/reviews").json() == {"count": 0, "average": None, "reviews": []}
    assert client.post(review, json={"rating": 6}, headers=GUEST).status_code == 422
    sent = client.post(review, json={"rating": 4, "text": "Quick and tidy"}, headers=GUEST)
    assert sent.status_code == 201 and sent.json()["review"]["rating"] == 4
    assert client.post(review, json={"rating": 1}, headers=GUEST).status_code == 409  # only once

    shown = client.get(f"{API}/reviews").json()
    assert shown["count"] == 1 and shown["average"] == 4
    assert shown["reviews"][0]["name"] == "Sam"  # first name only
    assert "Taylor" not in str(shown) and ref not in str(shown)

    hide = {"reviewHidden": True}
    assert client.patch(f"{API}/admin/orders/{ref}", json=hide, headers=admin).status_code == 200
    assert client.get(f"{API}/reviews").json()["count"] == 0


def test_new_admin_password_must_be_long(client, admin):
    short = {"currentPassword": ADMIN["password"], "newPassword": "short-123"}
    url = f"{API}/auth/change-password"
    assert client.post(url, json=short, headers=admin).status_code == 422


def test_errors_never_repeat_what_was_typed(client):
    response = client.post(f"{API}/auth/login", json={"email": "x", "password": "p" * 500})
    assert response.status_code == 422 and "ppppp" not in response.text


def test_change_password_logs_out_other_devices(client, admin):
    changed = client.post(
        f"{API}/auth/change-password",
        json={"currentPassword": ADMIN["password"], "newPassword": "another-password-456"},
        headers=admin,
    )
    assert changed.status_code == 200
    assert client.get(f"{API}/auth/me", headers=admin).status_code == 401
    assert client.get(f"{API}/auth/me", headers=bearer(changed.json())).status_code == 200
    client.post(f"{API}/auth/logout-all", headers=bearer(changed.json()))
    assert client.get(f"{API}/auth/me", headers=bearer(changed.json())).status_code == 401


def test_full_repair_journey(client, admin):
    ref = book(client)["order"]["id"]
    wrong = client.post(
        f"{API}/admin/orders/{ref}/status", json={"status": "repairing"}, headers=admin
    )
    assert wrong.status_code == 409

    move(client, admin, ref, "confirmed")
    move(client, admin, ref, "on-the-way")
    sent = client.put(
        f"{API}/admin/orders/{ref}/location", json={"lat": 53.45, "lon": -2.23}, headers=admin
    )
    assert sent.status_code == 200
    assert client.get(f"{API}/orders/{ref}", headers=GUEST).json()["etaMinutes"] > 0

    move(client, admin, ref, "repairing")
    assert client.get(f"{API}/orders/{ref}", headers=GUEST).json()["technician"] is None
    done = move(client, admin, ref, "completed", completion=DONE)
    assert done["receipt"]["number"].endswith("-0001")
    assert done["receipt"]["partsCost"] == 30 and done["paid"] and done["canUndo"]

    mine = client.get(f"{API}/orders/{ref}", headers=GUEST).json()["order"]
    assert "partsCost" not in mine["receipt"] and mine["warrantyUntil"]

    claim_url = f"{API}/orders/{ref}/warranty-claim"
    FakeSMTP.sent, FakeSMTP.broken = [], False
    claim = client.post(claim_url, json={"text": "Screen flickers"}, headers=GUEST)
    assert claim.status_code == 201, claim.text
    assert claim.json()["warrantyOf"] == ref and claim.json()["price"] == 0
    assert client.post(claim_url, json={"text": "Again"}, headers=GUEST).status_code == 409

    url = f"{API}/admin/notifications"
    inbox = client.get(url, headers=admin).json()
    assert {n["type"] for n in inbox["items"]} >= {"new_order", "warranty_claim"}
    warranty = next(n for n in inbox["items"] if n["type"] == "warranty_claim")
    assert warranty["link"] == "/admin?tab=warranty"  # opens the Warranty page
    one = inbox["items"][0]["id"]
    assert client.post(f"{url}/{one}/read", headers=admin).status_code == 200
    client.post(f"{url}/read-all", headers=admin)
    assert client.get(url, headers=admin).json()["unread"] == 0

    report = client.get(f"{API}/admin/reports/summary", headers=admin).json()
    assert report["revenue"] == 85 and report["profit"] == 55
    assert ref in client.get(f"{API}/admin/reports/orders.csv", headers=admin).text


def test_confirming_a_warranty_claim_says_so_in_the_email():
    order = {
        "_id": "FZ-2026-0009",
        "source": "warranty",
        "slot": {"date": "2030-01-07", "time": "10:00 – 11:00"},
        "customer": {"name": "Sam Taylor", "address": "12 Wilmslow Road", "postcode": "M20 6AG"},
        "device": {"brand": "Apple", "model": "iPhone 13"},
    }
    subject, body = mail.confirmation_text(order)
    assert "warranty claim is accepted" in subject
    assert "no charge" in body and "Our technician will visit you" in body
    assert "Monday 7 January 2030, 10:00 – 11:00" in body
    assert "booking" not in body


def test_undo_returns_the_last_step(client, admin):
    ref = book(client)["order"]["id"]
    finish(client, admin, ref)
    undone = client.post(f"{API}/admin/orders/{ref}/undo", headers=admin).json()
    assert undone["status"] == "repairing"
    assert undone["receipt"] is None and not undone["paid"]


def test_undo_cancel_needs_the_time_to_still_be_free(client, admin):
    ref = book(client)["order"]["id"]
    move(client, admin, ref, "cancelled", reason="Customer cancelled")
    book(client)  # someone else takes the time
    response = client.post(f"{API}/admin/orders/{ref}/undo", headers=admin)
    assert response.status_code == 409


def test_quote_reschedule_and_cancel(client, admin):
    ref = book(client, day=tomorrow(3))["order"]["id"]
    client.post(f"{API}/admin/orders/{ref}/quote", json={"amount": 99}, headers=admin)
    approved = client.post(
        f"{API}/orders/{ref}/quote-answer", json={"approve": True}, headers=GUEST
    ).json()
    assert approved["price"] == 99 and approved["quote"]["status"] == "approved"

    moved = client.post(
        f"{API}/orders/{ref}/reschedule",
        json={"date": tomorrow(4), "start": "11:00"},
        headers=GUEST,
    )
    assert moved.status_code == 200, moved.text
    assert moved.json()["slot"]["start"] == "11:00"

    cancelled = client.post(
        f"{API}/orders/{ref}/cancel", json={"reason": "Changed my mind"}, headers=GUEST
    )
    assert cancelled.json()["status"] == "cancelled"
    # A customer's cancellation is not something the admin can "undo".
    assert client.post(f"{API}/admin/orders/{ref}/undo", headers=admin).status_code == 409


def test_free_times_for_moving_a_visit(client):
    ref = book(client)["order"]["id"]
    url = f"{API}/orders/{ref}/availability"
    nothing = client.get(f"{API}/orders/FP-NOTREAL/availability", params={"date": tomorrow()})
    assert nothing.status_code == 404
    found = client.get(url, params={"date": tomorrow()}).json()
    # Its own time still counts as free.
    assert "10:00" in [slot["start"] for slot in found["slots"]]
    chosen = next(slot for slot in found["slots"] if slot["start"] == "11:00")
    assert chosen["time"] and chosen["travelMin"] > 0


def test_admin_can_move_a_visit_only_where_it_fits(client, admin):
    book(client, start="10:00")
    second = book(client, start="14:00")["order"]["id"]
    url = f"{API}/admin/orders/{second}/reschedule"
    clash = client.post(url, json={"date": tomorrow(), "start": "10:30"}, headers=admin)
    assert clash.status_code == 409
    fine = client.post(url, json={"date": tomorrow(), "start": "12:00"}, headers=admin)
    assert fine.status_code == 200, fine.text


def test_phone_booking_calendar_and_edits(client, admin):
    response = client.post(f"{API}/admin/orders", json=booking(), headers=admin)
    assert response.status_code == 201, response.text
    order = response.json()
    assert order["source"] == "phone" and order["status"] == "confirmed"
    assert order["manualCheck"]  # the postcode service is off in tests
    ics = client.get(f"{API}/orders/{order['id']}/calendar.ics", headers=GUEST)
    assert "BEGIN:VEVENT" in ics.text
    day = {"from": tomorrow(), "to": tomorrow()}
    visits = client.get(f"{API}/admin/schedule", params=day, headers=admin).json()
    assert [v["id"] for v in visits] == [order["id"]]
    edited = client.patch(
        f"{API}/admin/orders/{order['id']}",
        json={"paid": True, "adminNote": "Back door"},
        headers=admin,
    ).json()
    assert edited["paid"] and edited["payMethod"] == "cash"
    assert edited["adminNote"] == "Back door"


def test_chat(client, admin):
    ref = book(client)["order"]["id"]
    client.post(f"{API}/orders/{ref}/messages", json={"text": "Gate code 12"}, headers=GUEST)
    read = client.post(f"{API}/admin/orders/{ref}/messages/read", headers=admin).json()
    assert read["messages"][0]["from"] == "customer" and read["messages"][0]["readAt"]
    empty = client.post(f"{API}/orders/{ref}/messages", json={}, headers=GUEST)
    assert empty.status_code == 422


def test_uploads_are_saved_on_disk_as_links(client, admin, mongo):
    created = book(client)
    ref, token = created["order"]["id"], {"X-Upload-Token": created["uploadToken"]}
    url = f"{API}/orders/{ref}/attachments"

    disguised = {"file": ("evil.jpg", b"<script>alert(1)</script>", "image/jpeg")}
    assert client.post(url, files=disguised, headers=token).status_code == 422
    huge = {"file": ("big.jpg", JPEG + b"0" * (5 * 1024 * 1024), "image/jpeg")}
    assert client.post(url, files=huge, headers=token).status_code == 422
    unknown = client.post(f"{API}/orders/FP-NOTREAL/attachments", files={"file": ("a.jpg", JPEG)})
    assert unknown.status_code == 404
    assert stored_files() == 0  # refused files leave nothing behind

    saved = client.post(url, files={"file": ("../../crack.jpg", JPEG)}, headers=token)
    assert saved.status_code == 201, saved.text
    assert saved.json()["name"] == "crack.jpg"
    link = saved.json()["url"]
    assert link.startswith("http://testserver/files/") and link.endswith(".jpg")
    assert stored_files() == 1

    # MongoDB has only the short link: no file bytes and no server address.
    document = mongo["fixpoint_test"]["orders"].find_one({"_id": ref})
    assert document["attachments"][0]["url"] == link.removeprefix("http://testserver")

    fetched = client.get(link)
    assert fetched.content == JPEG and fetched.headers["content-type"] == "image/jpeg"
    assert fetched.headers["x-content-type-options"] == "nosniff"
    seen = client.get(f"{API}/admin/orders/{ref}", headers=admin).json()
    assert seen["attachments"][0]["url"] == link

    assert client.delete(f"{API}/admin/orders/{ref}", headers=admin).status_code == 200
    assert stored_files() == 0 and client.get(link).status_code == 404


def test_videos_can_be_played_in_parts(client):
    created = book(client)
    video = b"\x00\x00\x00\x18ftypmp42" + b"0" * (3 * 1024 * 1024)
    url = f"{API}/orders/{created['order']['id']}/attachments"
    saved = client.post(
        url, files={"file": ("clip.mp4", video)},
        headers={"X-Upload-Token": created["uploadToken"]},
    )
    assert saved.status_code == 201, saved.text
    link = saved.json()["url"]
    assert client.get(link).content == video
    part = client.get(link, headers={"Range": "bytes=0-11"})
    assert part.status_code == 206 and part.content == video[:12]


def test_only_our_own_file_names_are_served(client):
    for name in ("..%2F.env", ".env", "%2E%2E%5C.env", "a.jpg", "0" * 48 + ".exe"):
        assert client.get(f"/files/{name}").status_code == 404, name


def test_chat_photos_are_files_too(client, mongo):
    ref = book(client)["order"]["id"]
    url = f"{API}/orders/{ref}/messages"
    sent = client.post(url, json={"photo": PICTURE}, headers=GUEST)
    assert sent.status_code == 201, sent.text
    link = sent.json()["messages"][0]["photo"]
    assert client.get(link).content == JPEG
    assert "base64" not in str(mongo["fixpoint_test"]["orders"].find_one({"_id": ref}))
    for bad in ("https://evil.example/x.jpg", link, "data:image/jpeg;base64,not!!base64"):
        assert client.post(url, json={"photo": bad}, headers=GUEST).status_code == 422, bad
    assert stored_files() == 1


def test_technician_picture(client, admin):
    business = {"techName": "Ali", "techPhoto": PICTURE, "warrantyMonths": 3, "reviewLink": ""}
    url = f"{API}/admin/settings"
    saved = client.put(url, json={"business": business}, headers=admin).json()
    tech = saved["business"]["techPhoto"]
    assert client.get(tech).content == JPEG
    assert client.get(f"{API}/settings").json()["business"]["techPhoto"] == tech

    kept = client.put(url, json={"business": {**business, "techPhoto": tech}}, headers=admin)
    assert kept.json()["business"]["techPhoto"] == tech and stored_files() == 1
    # A request refused for another reason must not leave a file behind.
    refused = client.put(
        url, json={"business": business, "prices": {"nope": {"fixed": 1}}}, headers=admin
    )
    assert refused.status_code == 422 and stored_files() == 1

    new = client.put(url, json={"business": business}, headers=admin).json()
    assert new["business"]["techPhoto"] != tech and stored_files() == 1  # old one deleted
    client.delete(url, headers=admin)
    assert stored_files() == 0


def test_oversized_requests_are_refused(client):
    big = client.post(f"{API}/contact", content=b"x" * (3 * 1024 * 1024))
    assert big.status_code == 413
    unknown_size = client.post(f"{API}/contact", content=iter([b"x"]))
    assert unknown_size.status_code == 411


def test_accessory_prices_and_stock(client, admin):
    client.patch(
        f"{API}/admin/accessories/glass", json={"price": 8.5, "stock": 3}, headers=admin
    )
    cart = {
        "customer": booking()["customer"],
        "device": booking()["device"],
        "items": [{"id": "glass", "qty": 2, "price": 0}],
    }
    order = client.post(f"{API}/orders/accessories", json=cart).json()["order"]
    assert order["price"] == 17
    cart["items"] = [{"id": "glass", "qty": 5}]
    assert client.post(f"{API}/orders/accessories", json=cart).status_code == 409

    def stock():
        rows = client.get(f"{API}/admin/accessories", headers=admin).json()
        return next(r for r in rows if r["id"] == "glass")["stock"]

    # Accessories are delivered: there is no "repairing" step
    move(client, admin, order["id"], "confirmed")
    move(client, admin, order["id"], "on-the-way")
    url = f"{API}/admin/orders/{order['id']}/status"
    assert client.post(url, json={"status": "repairing"}, headers=admin).status_code == 409
    move(client, admin, order["id"], "completed", completion=DONE)
    assert stock() == 1
    client.post(f"{API}/admin/orders/{order['id']}/undo", headers=admin)
    assert stock() == 3


def test_owner_adds_edits_and_deletes_accessories(client, admin):
    shop = f"{API}/admin/accessories"
    new = client.post(
        shop,
        json={"name": "Mug", "text": "Hot", "price": 4.5, "stock": 2, "photo": PICTURE},
        headers=admin,
    )
    assert new.status_code == 201
    item = new.json()
    assert item["id"].startswith("acc-") and item["custom"] and item["image"].startswith("http")
    public = {a["id"]: a for a in client.get(f"{API}/accessories").json()}
    assert public[item["id"]]["name"] == "Mug" and public[item["id"]]["group"] == "other"
    assert public[item["id"]]["image"] == item["image"]

    # A customer can order it, and it comes out of stock
    cart = {
        "customer": booking()["customer"],
        "device": booking()["device"],
        "items": [{"id": item["id"], "qty": 2}],
    }
    assert client.post(f"{API}/orders/accessories", json=cart).json()["order"]["price"] == 9

    # A built-in item can be renamed, moved and given a picture, but not deleted
    changed = client.patch(
        f"{shop}/glass", json={"name": "Glass+", "group": "cases", "photo": PICTURE}, headers=admin
    ).json()
    assert changed["name"] == "Glass+" and changed["image"]
    assert client.delete(f"{shop}/glass", headers=admin).status_code == 409
    assert client.patch(f"{shop}/glass", json={"photo": ""}, headers=admin).json()["image"] is None
    kept = client.patch(f"{shop}/glass", json={"name": None}, headers=admin)
    assert kept.json()["name"] == "Glass+"
    assert client.patch(f"{shop}/glass", json={"group": "x"}, headers=admin).status_code == 422
    assert client.post(shop, json={"name": " "}, headers=admin).status_code == 422
    assert client.post(shop, json={"name": "A"}).status_code == 401

    assert client.delete(f"{shop}/{item['id']}", headers=admin).json() == {"deleted": True}
    assert client.delete(f"{shop}/{item['id']}", headers=admin).status_code == 404
    assert item["id"] not in {a["id"] for a in client.get(f"{API}/accessories").json()}


def test_social_links_only_accept_web_addresses(client, admin):
    settings = client.get(f"{API}/admin/settings", headers=admin).json()

    def save(link):
        business = {**settings["business"], "instagram": link}
        return client.put(f"{API}/admin/settings", json={"business": business}, headers=admin)

    assert save("javascript:alert(1)").status_code == 422
    assert save("https://instagram.com/fixpoint").status_code == 200
    assert client.get(f"{API}/settings").json()["business"]["instagram"].startswith("https://")
    assert client.get(f"{API}/settings").json()["business"]["facebook"] == ""


def test_settings_change_prices_and_working_days(client, admin):
    schedule = client.get(f"{API}/admin/settings", headers=admin).json()["schedule"]
    saved = client.put(
        f"{API}/admin/settings",
        json={
            "schedule": {**schedule, "workDays": []},
            "prices": {"iphone-screen-iphone-15": {"fixed": 99}},
        },
        headers=admin,
    )
    assert saved.status_code == 200, saved.text
    assert client.post(f"{API}/orders/repairs", json=booking()).status_code == 409
    quote = client.post(
        f"{API}/estimate", json={"device": booking()["device"], "issues": ["screen"]}
    ).json()
    assert quote["text"] == "£99"
    client.delete(f"{API}/admin/settings", headers=admin)
    assert client.post(f"{API}/orders/repairs", json=booking()).status_code == 201


def test_contact_messages(client, admin):
    sent = client.post(
        f"{API}/contact",
        json={"name": "Sam", "contact": "sam@example.com", "topic": "Hi", "message": "Hello"},
    )
    assert sent.status_code == 201
    message = client.get(f"{API}/admin/messages", headers=admin).json()[0]
    assert message["read"] is False
    url = f"{API}/admin/messages/{message['id']}"
    assert client.post(f"{url}/read", headers=admin).json()["read"] is True
    assert client.post(f"{url}/read?read=false", headers=admin).json()["read"] is False
    assert client.delete(url, headers=admin).status_code == 200
    bad = client.delete(f"{API}/admin/messages/not-an-id", headers=admin)
    assert bad.status_code == 404


def test_contact_photos(client, admin):
    sent = client.post(
        f"{API}/contact",
        json={
            "name": "Sam",
            "contact": "sam@example.com",
            "topic": "Hi",
            "phoneModel": "Galaxy S23",
            "message": "Cracked",
        },
    ).json()
    url = f"{API}/contact/{sent['id']}/attachments"
    token = {"X-Upload-Token": sent["uploadToken"]}
    wrong = client.post(url, files={"file": ("a.jpg", JPEG)}, headers={"X-Upload-Token": "x" * 20})
    assert wrong.status_code == 404
    assert client.post(url, files={"file": ("a.txt", b"hello")}, headers=token).status_code == 422
    for number in range(5):
        added = client.post(url, files={"file": (f"{number}.jpg", JPEG)}, headers=token)
        assert added.status_code == 201, added.text
    assert client.post(url, files={"file": ("6.jpg", JPEG)}, headers=token).status_code == 409
    assert stored_files() == 5

    message = client.get(f"{API}/admin/messages", headers=admin).json()[0]
    assert message["phoneModel"] == "Galaxy S23" and len(message["attachments"]) == 5
    assert "uploadHash" not in message and "uploadUntil" not in message
    assert client.get(message["attachments"][0]["url"]).content == JPEG
    read = client.post(f"{API}/admin/messages/{message['id']}/read", headers=admin).json()
    assert "uploadHash" not in read
    assert client.delete(f"{API}/admin/messages/{message['id']}", headers=admin).status_code == 200
    assert stored_files() == 0


def test_customers_notes_and_erasure(client, admin, mongo):
    created = book(client)
    ref = created["order"]["id"]
    client.post(
        f"{API}/orders/{ref}/attachments",
        files={"file": ("a.jpg", JPEG)},
        headers={"X-Upload-Token": created["uploadToken"]},
    )
    client.post(f"{API}/orders/{ref}/messages", json={"photo": PICTURE}, headers=GUEST)
    sent = client.post(
        f"{API}/contact",
        json={"name": "Sam", "contact": PHONE, "topic": "Hi", "message": "Call me"},
    ).json()
    client.post(
        f"{API}/contact/{sent['id']}/attachments",
        files={"file": ("b.jpg", JPEG)},
        headers={"X-Upload-Token": sent["uploadToken"]},
    )
    assert stored_files() == 3
    key = "g:+447700900123"
    base = f"{API}/admin/customers"
    note = client.post(f"{base}/notes", json={"id": key, "text": "Gate"}, headers=admin).json()
    edit = client.patch(f"{base}/notes/{note['id']}", json={"text": "VIP"}, headers=admin)
    assert edit.status_code == 200
    client.patch(
        f"{base}/meta",
        json={"id": key, "tags": ["VIP"], "followUpDate": tomorrow(0)},
        headers=admin,
    )
    for _ in range(2):  # a due follow-up is announced only once a day
        inbox = client.get(f"{API}/admin/notifications", headers=admin).json()
    assert [n["type"] for n in inbox["items"]].count("follow_up_due") == 1

    listed = client.get(base, headers=admin).json()
    assert len(listed) == 1 and listed[0]["orderCount"] == 1
    assert listed[0]["tags"] == ["VIP"] and listed[0]["notes"][0]["text"] == "VIP"
    assert "sam@example.com" in client.get(f"{base}/export.csv", headers=admin).text

    erased = client.post(f"{base}/erase", json={"id": key}, headers=admin)
    assert erased.status_code == 200, erased.text
    order = client.get(f"{API}/admin/orders/{ref}", headers=admin).json()
    assert order["customer"]["name"] == "Deleted customer"
    assert order["customer"]["phone"] == "" and order["location"] is None
    assert order["attachments"] == [] and order["messages"] == []
    # Nothing personal is left anywhere in the database.
    db = mongo["fixpoint_test"]
    assert stored_files() == 0
    for name in db.list_collection_names():
        for document in db[name].find():
            text = str(document)
            for personal in ("sam@example.com", "Sam Taylor", "7700900123", "Wilmslow"):
                assert personal not in text, f"{personal} still in {name}"


def test_delete_order_and_search(client, admin):
    ref = book(client)["order"]["id"]
    found = client.get(f"{API}/admin/orders", params={"q": "sam"}, headers=admin).json()
    assert found["total"] == 1
    pattern = client.get(f"{API}/admin/orders", params={"q": ".*"}, headers=admin).json()
    assert pattern["total"] == 0  # search text is not treated as a pattern
    assert client.delete(f"{API}/admin/orders/{ref}", headers=admin).status_code == 200
    assert client.get(f"{API}/admin/orders/{ref}", headers=admin).status_code == 404


def test_templates_preferences_and_admin_login(client, admin):
    templates = client.get(f"{API}/admin/templates", headers=admin).json()
    assert len(templates) == 5
    client.put(f"{API}/admin/templates", json=templates[:2], headers=admin)
    assert len(client.get(f"{API}/admin/templates", headers=admin).json()) == 2
    client.put(f"{API}/admin/preferences", json={"sound": True}, headers=admin)
    assert client.get(f"{API}/admin/preferences", headers=admin).json()["sound"]
    assert client.post(f"{API}/auth/login", json=ADMIN).json()["user"]["email"] == ADMIN["email"]


# ---------------------------------------------------------------- customer accounts

CUSTOMER = {"name": "Sam Customer", "email": "Sam@Example.com", "password": "sam-password-1"}


def sign_up(client, **changes):
    return client.post(f"{API}/auth/signup", json={**CUSTOMER, **changes})


def test_customer_can_sign_up_and_log_in(client):
    made = sign_up(client)
    assert made.status_code == 201 and "passwordHash" not in made.text
    assert made.json()["user"]["role"] == "customer"
    assert made.json()["user"]["email"] == "sam@example.com"
    login = client.post(f"{API}/auth/login", json={**CUSTOMER, "email": "sam@example.com"})
    assert login.status_code == 200 and login.json()["user"]["role"] == "customer"
    me = client.get(f"{API}/auth/me", headers=bearer(login.json()))
    assert me.json()["name"] == "Sam Customer"
    wrong = client.post(f"{API}/auth/login", json={**CUSTOMER, "password": "not-the-password"})
    assert wrong.status_code == 401


def test_sign_up_checks_the_details(client):
    assert sign_up(client).status_code == 201
    assert sign_up(client, email="sam@example.com").status_code == 409  # same email
    assert sign_up(client, email="other@example.com", password="short").status_code == 422
    assert sign_up(client, email="not-an-email").status_code == 422
    assert sign_up(client, email="b@example.com", phone="abc").status_code == 422


def test_sign_up_can_never_make_an_admin(client, admin, mongo):
    for extra in ({"role": "admin"}, {"isAdmin": True}):
        made = sign_up(client, email=f"x{len(extra)}{list(extra)[0]}@example.com", **extra)
        assert made.json()["user"]["role"] == "customer"
        assert client.get(f"{API}/admin/orders", headers=bearer(made.json())).status_code == 401
    # an admin's email can't be taken over by signing up
    assert sign_up(client, email=ADMIN["email"]).status_code == 409
    users = mongo["fixpoint_test"]["users"]
    assert users.count_documents({"role": "admin"}) == 1


def test_customer_token_is_refused_everywhere_in_admin(client):
    token = bearer(sign_up(client).json())
    for path in ("orders", "customers", "messages", "notifications", "settings"):
        assert client.get(f"{API}/admin/{path}", headers=token).status_code == 401, path


def test_orders_made_while_logged_in_show_in_my_orders(client):
    me = bearer(sign_up(client).json())
    other = bearer(sign_up(client, email="other@example.com").json())
    body = booking(start="10:00")
    mine = client.post(f"{API}/orders/repairs", json=body, headers=me)
    assert mine.status_code == 201
    guest = client.post(f"{API}/orders/repairs", json=booking(start="14:00"))
    assert guest.status_code == 201
    listed = client.get(f"{API}/auth/my-orders", headers=me).json()["items"]
    assert [o["id"] for o in listed] == [mine.json()["order"]["id"]]
    assert "userId" not in mine.text and "userId" not in str(listed)
    assert client.get(f"{API}/auth/my-orders", headers=other).json()["items"] == []
    assert client.get(f"{API}/auth/my-orders").status_code == 401


def test_a_bad_token_on_booking_still_books_as_a_guest(client):
    forged = {"Authorization": "Bearer not-a-real-token"}
    assert client.post(f"{API}/orders/repairs", json=booking(), headers=forged).status_code == 201


# ------------------------------------------------ prices per model and custom services


def put_settings(client, admin, **parts):
    return client.put(f"{API}/admin/settings", json=parts, headers=admin)


def estimate_for(client, model="iPhone 13", brand="Apple", kind="phone", issues=("screen",)):
    body = {"device": {"kind": kind, "brand": brand, "model": model}, "issues": list(issues)}
    return client.post(f"{API}/estimate", json=body).json()


def test_a_price_for_one_model_beats_the_price_list(client, admin):
    assert estimate_for(client)["min"] == 55  # from the price list
    own = {"phone|Apple|iPhone 13|screen": {"fixed": 49.5}}
    saved = put_settings(client, admin, modelPrices=own)
    assert saved.status_code == 200
    assert saved.json()["modelPrices"] == {"phone|apple|iphone 13|screen": {"fixed": 49.5}}
    assert estimate_for(client)["min"] == 49.5
    assert estimate_for(client, model="iPhone 12")["min"] != 49.5  # only that model changed
    # visitors get it too, and a booking uses it
    assert client.get(f"{API}/settings").json()["modelPrices"]
    made = client.post(f"{API}/orders/repairs", json=booking()).json()["order"]
    assert made["estimate"]["min"] == 49.5
    # "quote" (no price at all), free, and going back to the list
    put_settings(client, admin, modelPrices={"phone|apple|iphone 13|screen": {}})
    assert estimate_for(client)["min"] is None
    put_settings(client, admin, modelPrices={"phone|apple|iphone 13|screen": {"free": True}})
    assert estimate_for(client)["max"] == 0
    put_settings(client, admin, modelPrices={})
    assert estimate_for(client)["min"] == 55


def test_a_tablet_can_have_its_own_price(client, admin):
    before = estimate_for(client, "iPad Air", "Apple", "tablet")["min"]
    own = {"tablet|apple|ipad air|screen": {"min": 90, "max": 120}}
    put_settings(client, admin, modelPrices=own)
    air = estimate_for(client, "iPad Air", "Apple", "tablet")
    assert (air["min"], air["max"], air["text"]) == (90, 120, "£90 – £120")
    assert estimate_for(client, "iPad Pro", "Apple", "tablet")["min"] == before


def service(**changes):
    return {"id": "svc-test01", "name": "Camera clean", "price": {"fixed": 20}, **changes}


def test_custom_service_with_discount_and_extra_charge(client, admin):
    def price(**changes):
        assert put_settings(client, admin, services=[service(**changes)]).status_code == 200
        return estimate_for(client, issues=["svc-test01"])

    assert price()["min"] == 20
    assert price(discount={"type": "percent", "value": 25})["min"] == 15
    assert price(discount={"type": "amount", "value": 5})["min"] == 15
    assert price(extra={"label": "Urgent", "amount": 4})["min"] == 24
    both = price(discount={"type": "percent", "value": 50}, extra={"amount": 3})
    assert both["min"] == both["max"] == 13  # (20 - 50%) + 3
    gone = price(discount={"type": "percent", "value": 50, "until": "2000-01-01"})
    assert gone["min"] == 20  # the offer ended
    ranged = price(price={"min": 20, "max": 40}, discount={"type": "percent", "value": 10})
    assert (ranged["min"], ranged["max"]) == (18, 36)
    assert price(price={})["min"] is None  # no price: quoted
    assert price(active=False)["min"] is None  # switched off
    assert price(price={"free": True})["max"] == 0


def test_a_service_can_have_a_fee_for_each_model(client, admin):
    models = [
        {"kind": "phone", "brand": "Apple", "model": "iPhone 13", "fee": 30},
        {"kind": "phone", "brand": "Samsung", "model": "Galaxy S22"},
    ]
    put_settings(client, admin, services=[service(models=models)])
    assert estimate_for(client, issues=["svc-test01"])["min"] == 30  # its own fee
    assert estimate_for(client, "Galaxy S22", "Samsung", issues=["svc-test01"])["min"] == 20
    assert estimate_for(client, "iPhone 12", issues=["svc-test01"])["min"] == 20  # everyone else
    put_settings(client, admin, services=[service(models=models, onlyModels=True)])
    assert estimate_for(client, "iPhone 12", issues=["svc-test01"])["min"] is None  # not offered
    assert estimate_for(client, issues=["svc-test01"])["min"] == 30


def test_service_and_price_settings_are_checked(client, admin):
    bad = [
        {"services": [service(), service()]},  # same id twice
        {"services": [service(id="screen")]},  # not a custom id
        {"services": [service(price={"min": 50, "max": 10})]},
        {"services": [service(discount={"type": "percent", "value": 150})]},
        {"services": [service(onlyModels=True)]},  # "only these models" but none chosen
        {"services": [service(name="")]},
        {"modelPrices": {"phone|apple|iphone 13": {"fixed": 5}}},  # not a full key
        {"modelPrices": {"watch|apple|x|screen": {"fixed": 5}}},
        {"modelPrices": {"phone|apple|iphone 13|screen": {"min": 9, "max": 1}}},
    ]
    for body in bad:
        assert put_settings(client, admin, **body).status_code == 422, body
    # only the admin can change prices
    assert client.put(f"{API}/admin/settings", json={"services": []}).status_code == 401
    customer = bearer(client.post(f"{API}/auth/signup", json={
        "name": "Sam", "email": "sam@example.com", "password": "sam-password-1"}).json())
    refused = client.put(f"{API}/admin/settings", json={"services": []}, headers=customer)
    assert refused.status_code == 401


def test_a_deleted_service_keeps_its_name_for_old_orders(client, admin):
    put_settings(client, admin, services=[service()])
    made = client.post(f"{API}/orders/repairs", json=booking(issues=["svc-test01"])).json()["order"]
    assert made["estimate"]["min"] == 20
    put_settings(client, admin, services=[])
    settings = client.get(f"{API}/settings").json()
    assert settings["services"] == [] and settings["serviceNames"]["svc-test01"] == "Camera clean"
    csv = client.get(f"{API}/admin/reports/orders.csv", headers=admin).text
    assert "Camera clean" in csv


def test_reset_puts_prices_back(client, admin):
    own = {"phone|apple|iphone 13|screen": {"fixed": 1}}
    put_settings(client, admin, modelPrices=own, services=[service()])
    assert client.delete(f"{API}/admin/settings", headers=admin).status_code == 200
    settings = client.get(f"{API}/settings").json()
    assert settings["modelPrices"] == {} and settings["services"] == []


def test_forgot_password_emails_a_one_time_link(client, admin, monkeypatch):
    FakeSMTP.sent, FakeSMTP.broken = [], False
    monkeypatch.setattr(mail.smtplib, "SMTP", FakeSMTP)
    config = get_settings()
    forgot = f"{API}/auth/forgot-password"
    # Without email set up the owner is told, instead of waiting for nothing
    assert client.post(forgot, json={"email": ADMIN["email"]}).status_code == 503
    monkeypatch.setattr(config, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(config, "smtp_user", "robot@example.com")

    # Unknown address: the same answer, and no email
    assert client.post(forgot, json={"email": "nobody@example.com"}).json() == {"ok": True}
    assert FakeSMTP.sent == []
    assert client.post(forgot, json={"email": ADMIN["email"]}).json() == {"ok": True}
    [message] = FakeSMTP.sent
    assert message["To"] == ADMIN["email"]
    token = re.search(r"reset=([\w-]+)", message.get_content()).group(1)

    reset = f"{API}/auth/reset-password"
    short = client.post(reset, json={"token": token, "newPassword": "short-pw"})
    assert short.status_code == 422
    done = client.post(reset, json={"token": token, "newPassword": "brand-new-password-1"})
    assert done.status_code == 200 and done.json()["user"]["role"] == "admin"
    # Once only; the old password and old logins stop working
    again = client.post(reset, json={"token": token, "newPassword": "another-password-2"})
    assert again.status_code == 400
    assert client.get(f"{API}/auth/me", headers=admin).status_code == 401
    login = client.post(f"{API}/auth/login", json=ADMIN)
    assert login.status_code == 401
    new = {"email": ADMIN["email"], "password": "brand-new-password-1"}
    assert client.post(f"{API}/auth/login", json=new).status_code == 200


def test_admin_can_change_the_login_email(client, admin):
    url = f"{API}/auth/change-email"
    wrong = {"currentPassword": "not-it", "newEmail": "boss@shop.example.com"}
    assert client.post(url, json=wrong, headers=admin).status_code == 422
    right = {"currentPassword": ADMIN["password"], "newEmail": "Boss@Shop.example.com"}
    changed = client.post(url, json=right, headers=admin)
    assert changed.status_code == 200
    assert changed.json()["user"]["email"] == "boss@shop.example.com"
    assert client.get(f"{API}/auth/me", headers=admin).status_code == 401  # others logged out
    new = {"email": "boss@shop.example.com", "password": ADMIN["password"]}
    assert client.post(f"{API}/auth/login", json=new).status_code == 200
    assert client.post(f"{API}/auth/login", json=ADMIN).status_code == 401
    # A restart does not bring the old admin back from .env
    config = get_settings()
    old = config.admin_email, config.admin_password
    config.admin_email, config.admin_password = ADMIN["email"], ADMIN["password"]
    try:
        client.portal.call(admins.create_first_admin)
    finally:
        config.admin_email, config.admin_password = old
    assert client.post(f"{API}/auth/login", json=ADMIN).status_code == 401


def test_a_day_can_run_all_24_hours(client, admin):
    """Settings -> Hours: open from midnight to midnight ("24:00" is the end of the day)."""
    url = f"{API}/admin/settings"
    schedule = client.get(url, headers=admin).json()["schedule"]
    for bad in ("25:00", "24:30", "7pm"):
        shut = client.put(url, json={"schedule": {**schedule, "dayEnd": bad}}, headers=admin)
        assert shut.status_code == 422, bad
    backwards = {**schedule, "dayStart": "09:00", "dayEnd": "09:00"}
    assert client.put(url, json={"schedule": backwards}, headers=admin).status_code == 422

    saved = client.put(
        url, json={"schedule": {**schedule, "dayStart": "00:00", "dayEnd": "24:00"}}, headers=admin
    )
    assert saved.status_code == 200, saved.text
    assert client.get(f"{API}/settings").json()["schedule"]["dayEnd"] == "24:00"

    params = {"date": tomorrow(), "lat": 53.4167, "lon": -2.2306}
    found = client.get(f"{API}/availability", params=params).json()["slots"]
    starts = [s["start"] for s in found]
    assert starts[0] < "01:00" and "23:00" in starts  # from the early hours to the last full hour
    assert "23:30" not in starts  # a one-hour repair could not finish by midnight

    late = client.post(f"{API}/orders/repairs", json=booking(start="23:00"))
    assert late.status_code == 201, late.text
    order = late.json()["order"]
    assert order["slot"]["time"] == "11:00pm – 12:00am"
    ics = client.get(f"{API}/orders/{order['id']}/calendar.ics", headers=GUEST).text
    day = tomorrow().replace("-", "")
    assert f"DTSTART;TZID=Europe/London:{day}T230000" in ics
    next_day = (date.fromisoformat(tomorrow()) + timedelta(days=1)).strftime("%Y%m%d")
    assert f"DTEND;TZID=Europe/London:{next_day}T000000" in ics
