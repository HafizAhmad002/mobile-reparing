import io
from datetime import timedelta

from conftest import bearer, stored_files
from PIL import Image

from app.rules import utcnow

API = "/api"
ADMIN_BLOG = f"{API}/admin/blog"


def photo(size=(2400, 1200), kind="JPEG", mode="RGB") -> bytes:
    out = io.BytesIO()
    Image.new(mode, size, (200, 40, 40)).save(out, kind)
    return out.getvalue()


def post(client, admin, **fields) -> dict:
    body = {
        "title": "Is your phone wet?",
        "body": "Turn it **off**.",
        "metaDescription": "Wet phone.",
    }
    response = client.post(ADMIN_BLOG, json={**body, **fields}, headers=admin)
    assert response.status_code == 201, response.text
    return response.json()


def publish(client, admin, post_id, **fields):
    return client.patch(
        f"{ADMIN_BLOG}/{post_id}", json={"status": "published", **fields}, headers=admin
    )


def test_blog_needs_an_admin(client, admin):
    assert client.get(ADMIN_BLOG).status_code == 401
    assert client.post(ADMIN_BLOG, json={"title": "x"}).status_code == 401
    assert client.post(f"{ADMIN_BLOG}/preview", json={"body": "x"}).status_code == 401
    assert client.post(f"{ADMIN_BLOG}/image", files={"file": ("a.jpg", photo())}).status_code == 401
    customer = client.post(
        f"{API}/auth/signup",
        json={"name": "Sam", "email": "sam@example.com", "password": "a-long-password"},
    ).json()
    assert client.get(ADMIN_BLOG, headers=bearer(customer)).status_code == 401
    assert client.get(ADMIN_BLOG, headers=admin).json() == []


def test_slug_is_made_from_the_title_and_stays_unique(client, admin):
    first = post(client, admin, title="Don’t panic: wet phone?!")
    assert first["slug"] == "dont-panic-wet-phone"
    assert post(client, admin, title="Don’t panic: wet phone?!")["slug"] == "dont-panic-wet-phone-2"
    chosen = post(client, admin, slug="my-own-address")
    assert chosen["slug"] == "my-own-address"
    taken = client.post(
        ADMIN_BLOG, json={"title": "Other", "slug": "my-own-address"}, headers=admin
    )
    assert taken.status_code == 409
    clash = client.patch(
        f"{ADMIN_BLOG}/{first['id']}", json={"slug": "my-own-address"}, headers=admin
    )
    assert clash.status_code == 409
    assert (
        client.post(ADMIN_BLOG, json={"title": "x", "slug": "Bad Slug!"}, headers=admin).status_code
        == 422
    )
    assert client.post(ADMIN_BLOG, json={"title": "???"}, headers=admin).status_code == 422


def test_markdown_is_made_safe(client, admin):
    body = (
        "# Big\n\nHello <script>alert(1)</script> **bold**\n\n"
        "[ok](https://example.com) [bad](javascript:alert(1))\n\n"
        '<img src=x onerror="alert(1)"> <a href="/services/screen-repair" onclick="x()">own</a>\n\n'
        "- one\n- two\n"
    )
    html = post(client, admin, body=body)["bodyHtml"]
    assert "<script" not in html and "alert(1)</script" not in html
    assert "onerror" not in html and "onclick" not in html and "javascript:" not in html
    assert "<img" not in html and "<h1" not in html
    assert "<h2>Big</h2>" in html and "<strong>bold</strong>" in html
    assert 'href="https://example.com"' in html and 'rel="noopener noreferrer"' in html
    assert 'href="/services/screen-repair"' in html
    assert "<li>one</li>" in html
    live = client.post(f"{ADMIN_BLOG}/preview", json={"body": body}, headers=admin).json()
    assert live["html"] == html  # the live preview is exactly what is saved


def test_draft_is_hidden_and_published_is_shown(client, admin):
    draft = post(client, admin)
    assert draft["status"] == "draft" and draft["publishedAt"] is None
    assert client.get(f"{API}/blog").json() == []
    assert client.get(f"{API}/blog/{draft['slug']}").status_code == 404

    shown = publish(client, admin, draft["id"]).json()
    assert shown["status"] == "published" and shown["publishedAt"]
    listing = client.get(f"{API}/blog").json()
    assert [p["slug"] for p in listing] == [draft["slug"]]
    assert "body" not in listing[0] and "bodyHtml" not in listing[0]
    one = client.get(f"{API}/blog/{draft['slug']}").json()
    assert "<strong>off</strong>" in one["bodyHtml"]
    assert "status" not in one and "previousSlugs" not in one and "body" not in one

    # no summary written: the meta description is shown instead
    assert listing[0]["excerpt"] == "Wet phone."
    back = client.patch(f"{ADMIN_BLOG}/{draft['id']}", json={"status": "draft"}, headers=admin)
    assert back.status_code == 200
    assert client.get(f"{API}/blog/{draft['slug']}").status_code == 404

    later = (utcnow() + timedelta(days=2)).isoformat()
    publish(client, admin, draft["id"], publishedAt=later)
    assert client.get(f"{API}/blog").json() == []  # a future date is not shown yet


def test_newest_first(client, admin):
    older = post(client, admin, title="Older")
    newer = post(client, admin, title="Newer")
    day = utcnow() - timedelta(days=5)
    publish(client, admin, older["id"], publishedAt=day.isoformat())
    publish(client, admin, newer["id"])
    assert [p["title"] for p in client.get(f"{API}/blog").json()] == ["Newer", "Older"]


def test_publishing_needs_the_basics(client, admin):
    empty = post(client, admin, body="", metaDescription="")
    assert publish(client, admin, empty["id"]).status_code == 422
    no_meta = post(client, admin, metaDescription="")
    assert publish(client, admin, no_meta["id"]).status_code == 422
    too_long = client.patch(
        f"{ADMIN_BLOG}/{no_meta['id']}", json={"metaDescription": "x" * 161}, headers=admin
    )
    assert too_long.status_code == 422


def test_picture_is_resized_and_saved_as_webp(client, admin):
    for sample in (photo(), photo(kind="PNG", size=(500, 300)), photo(kind="WEBP")):
        response = client.post(f"{ADMIN_BLOG}/image", files={"file": ("a", sample)}, headers=admin)
        assert response.status_code == 201, response.text
        link = response.json()["link"]
        assert link.endswith(".webp")
        saved = client.get(link)
        assert saved.status_code == 200 and saved.headers["content-type"] == "image/webp"
        opened = Image.open(io.BytesIO(saved.content))
        assert opened.format == "WEBP" and opened.width <= 1600
    assert stored_files() == 3

    fake = client.post(
        f"{ADMIN_BLOG}/image", files={"file": ("a.jpg", b"not a picture")}, headers=admin
    )
    assert fake.status_code == 422
    svg = client.post(
        f"{ADMIN_BLOG}/image", files={"file": ("a.svg", b"<svg onload=x>")}, headers=admin
    )
    assert svg.status_code == 422
    assert stored_files() == 3


def test_big_photo_is_made_1600_wide(client, admin):
    link = client.post(f"{ADMIN_BLOG}/image", files={"file": ("a", photo())}, headers=admin).json()[
        "link"
    ]
    opened = Image.open(io.BytesIO(client.get(link).content))
    assert opened.size == (1600, 800)


def test_picture_needs_alt_text_and_is_removed_with_the_post(client, admin):
    link = client.post(f"{ADMIN_BLOG}/image", files={"file": ("a", photo())}, headers=admin).json()[
        "link"
    ]
    no_alt = client.post(ADMIN_BLOG, json={"title": "With picture", "image": link}, headers=admin)
    assert no_alt.status_code == 422
    unknown = client.post(
        ADMIN_BLOG,
        json={"title": "x", "image": "https://evil.example/a.jpg", "imageAlt": "x"},
        headers=admin,
    )
    assert unknown.status_code == 422
    made = post(client, admin, image=link, imageAlt="A wet phone in rice")
    assert made["image"].endswith(link)  # the full address is sent back
    assert (
        client.delete(f"{ADMIN_BLOG}/image", params={"link": link}, headers=admin).status_code
        == 409
    )
    again = client.patch(f"{ADMIN_BLOG}/{made['id']}", json={"image": made["image"]}, headers=admin)
    assert again.status_code == 200 and again.json()["image"] == made["image"]
    assert stored_files() == 1

    assert client.delete(f"{ADMIN_BLOG}/{made['id']}", headers=admin).status_code == 200
    assert stored_files() == 0
    assert client.delete(f"{ADMIN_BLOG}/{made['id']}", headers=admin).status_code == 404


def test_unsaved_picture_can_be_removed(client, admin):
    link = client.post(f"{ADMIN_BLOG}/image", files={"file": ("a", photo())}, headers=admin).json()[
        "link"
    ]
    assert (
        client.delete(f"{ADMIN_BLOG}/image", params={"link": link}, headers=admin).status_code
        == 200
    )
    assert stored_files() == 0
    bad = client.delete(
        f"{ADMIN_BLOG}/image", params={"link": "/files/../../etc/passwd"}, headers=admin
    )
    assert bad.status_code == 422


def test_replacing_the_picture_deletes_the_old_one(client, admin):
    first = client.post(
        f"{ADMIN_BLOG}/image", files={"file": ("a", photo())}, headers=admin
    ).json()["link"]
    second = client.post(
        f"{ADMIN_BLOG}/image", files={"file": ("a", photo())}, headers=admin
    ).json()["link"]
    made = post(client, admin, image=first, imageAlt="One")
    client.patch(
        f"{ADMIN_BLOG}/{made['id']}", json={"image": second, "imageAlt": "Two"}, headers=admin
    )
    assert stored_files() == 1
    removed = client.patch(f"{ADMIN_BLOG}/{made['id']}", json={"image": ""}, headers=admin).json()
    assert removed["image"] == "" and removed["imageAlt"] == ""
    assert stored_files() == 0


def test_a_picture_that_ships_with_the_website_is_allowed(client, admin):
    made = post(client, admin, image="/images/blog/camera-ring.jpg", imageAlt="A camera ring")
    assert made["image"] == "/images/blog/camera-ring.jpg"  # not the API address
    assert client.delete(f"{ADMIN_BLOG}/{made['id']}", headers=admin).status_code == 200


def test_old_address_redirects_after_the_slug_changes(client, admin):
    made = post(client, admin, slug="old-address")
    # never public: no redirect needed
    client.patch(f"{ADMIN_BLOG}/{made['id']}", json={"slug": "second-address"}, headers=admin)
    assert client.get(f"{ADMIN_BLOG}/{made['id']}", headers=admin).json()["previousSlugs"] == []

    publish(client, admin, made["id"])
    changed = client.patch(
        f"{ADMIN_BLOG}/{made['id']}", json={"slug": "new-address"}, headers=admin
    )
    assert changed.json()["previousSlugs"] == ["second-address"]
    moved = client.get(f"{API}/blog/second-address", follow_redirects=False)
    assert moved.status_code == 301 and moved.headers["location"] == f"{API}/blog/new-address"
    followed = client.get(f"{API}/blog/second-address")
    assert followed.status_code == 200 and followed.json()["slug"] == "new-address"

    # a second change keeps both, and going back to an old address removes it from the list
    client.patch(f"{ADMIN_BLOG}/{made['id']}", json={"slug": "third-address"}, headers=admin)
    assert client.get(f"{API}/blog/new-address", follow_redirects=False).status_code == 301
    back = client.patch(
        f"{ADMIN_BLOG}/{made['id']}", json={"slug": "second-address"}, headers=admin
    )
    assert sorted(back.json()["previousSlugs"]) == ["new-address", "third-address"]
    assert client.get(f"{API}/blog/second-address", follow_redirects=False).status_code == 200

    # an old address can't be taken by another post, and a draft does not redirect
    taken = client.post(ADMIN_BLOG, json={"title": "Other", "slug": "new-address"}, headers=admin)
    assert taken.status_code == 409
    client.patch(f"{ADMIN_BLOG}/{made['id']}", json={"status": "draft"}, headers=admin)
    assert client.get(f"{API}/blog/new-address", follow_redirects=False).status_code == 404


def test_related_service_and_category(client, admin):
    made = post(client, admin, relatedService="screen-repair", category="Screen")
    assert made["relatedService"] == "screen-repair" and made["category"] == "Screen"
    bad = client.patch(
        f"{ADMIN_BLOG}/{made['id']}", json={"relatedService": "Not A Slug!"}, headers=admin
    )
    assert bad.status_code == 422
    publish(client, admin, made["id"])
    shown = client.get(f"{API}/blog/{made['slug']}").json()
    assert shown["relatedService"] == "screen-repair" and shown["minutes"] == 1
    assert shown["author"] == "FixZeno"


def test_unknown_post(client, admin):
    assert client.get(f"{API}/blog/nothing-here").status_code == 404
    assert client.get(f"{API}/blog/Bad%20Slug").status_code == 404
    assert client.get(f"{ADMIN_BLOG}/post-ffffffff", headers=admin).status_code == 404
    assert (
        client.patch(f"{ADMIN_BLOG}/post-ffffffff", json={"title": "x"}, headers=admin).status_code
        == 404
    )
