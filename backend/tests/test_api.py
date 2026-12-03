import asyncio
import base64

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

from app import admins, mail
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


def finish(client, admin, ref):
    for status in ("confirmed", "on-the-way", "repairing"):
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


def test_guest_tracking_needs_the_right_phone(client):
    ref = book(client)["order"]["id"]
    url = f"{API}/orders/{ref}"
    assert client.get(url).status_code == 401
    assert client.get(url, headers={"X-Order-Phone": "9999"}).status_code == 404
    assert client.get(url, headers=GUEST).status_code == 200
    found = client.post(f"{API}/orders/lookup", json={"ref": ref.lower(), "phone": PHONE})
    assert found.json()["order"]["id"] == ref


def test_guessing_the_phone_digits_is_blocked(client):
    ref = book(client)["order"]["id"]
    codes = [
        client.get(f"{API}/orders/{ref}", headers={"X-Order-Phone": f"{n:04d}"}).status_code
        for n in range(1000, 1012)
    ]
    assert codes[-1] == 429
    assert client.get(f"{API}/orders/{ref}", headers=GUEST).status_code == 429


def test_admin_routes_are_protected(client):
    for path in ("orders", "customers", "messages", "notifications", "settings"):
        assert client.get(f"{API}/admin/{path}").status_code == 401, path
    forged = {"Authorization": "Bearer not-a-real-token"}
    assert client.get(f"{API}/admin/orders", headers=forged).status_code == 401


def test_there_are_no_customer_accounts(client):
    assert client.post(f"{API}/auth/signup", json={}).status_code == 404
    assert client.get(f"{API}/me/orders").status_code == 404


def test_admin_login_and_lockout(client, admin, mongo):
    right = client.post(f"{API}/auth/login", json=ADMIN)
    assert right.status_code == 200 and "passwordHash" not in right.text
    assert client.get(f"{API}/auth/me", headers=admin).json()["email"] == ADMIN["email"]
    # A leftover account that is not an admin can never log in.
    mongo["fixpoint_test"]["users"].update_one({}, {"$set": {"role": "customer"}})
    assert client.post(f"{API}/auth/login", json=ADMIN).status_code == 401
    assert client.get(f"{API}/admin/orders", headers=admin).status_code == 401
    wrong = {"email": ADMIN["email"], "password": "secret-typed-wrong"}
    codes = [client.post(f"{API}/auth/login", json=wrong).status_code for _ in range(5)]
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
    book(client, start="09:00")
    assert FakeSMTP.sent == []  # switched off

    saved = client.put(prefs, json={"emailOrders": True}, headers=admin).json()
    assert saved["emailOrders"] and saved["emailReady"]
    ref = book(client, start="11:00")["order"]["id"]
    assert len(FakeSMTP.sent) == 1
    message = FakeSMTP.sent[0]
    assert message["To"] == ADMIN["email"] and ref in message["Subject"]
    assert "Sam Taylor" in message.get_content()

    FakeSMTP.broken = True  # a mail problem must never stop a booking
    book(client, start="14:00")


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
    claim = client.post(claim_url, json={"text": "Screen flickers"}, headers=GUEST)
    assert claim.status_code == 201, claim.text
    assert claim.json()["warrantyOf"] == ref and claim.json()["price"] == 0
    assert client.post(claim_url, json={"text": "Again"}, headers=GUEST).status_code == 409

    url = f"{API}/admin/notifications"
    inbox = client.get(url, headers=admin).json()
    assert {n["type"] for n in inbox["items"]} >= {"new_order", "warranty_claim"}
    one = inbox["items"][0]["id"]
    assert client.post(f"{url}/{one}/read", headers=admin).status_code == 200
    client.post(f"{url}/read-all", headers=admin)
    assert client.get(url, headers=admin).json()["unread"] == 0

    report = client.get(f"{API}/admin/reports/summary", headers=admin).json()
    assert report["revenue"] == 85 and report["profit"] == 55
    assert ref in client.get(f"{API}/admin/reports/orders.csv", headers=admin).text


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
    assert client.get(url, params={"date": tomorrow()}).status_code == 401
    found = client.get(url, params={"date": tomorrow()}, headers=GUEST).json()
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
    assert client.post(url, files={"file": ("a.jpg", JPEG)}).status_code == 401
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

    finish(client, admin, order["id"])
    assert stock() == 1
    client.post(f"{API}/admin/orders/{order['id']}/undo", headers=admin)
    assert stock() == 3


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
