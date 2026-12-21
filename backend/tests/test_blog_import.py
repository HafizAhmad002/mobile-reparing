import json
import re
from pathlib import Path

from test_blog import ADMIN_BLOG, API

from app import import_blog

ORIGINAL = [
    "phone-got-wet",
    "battery-signs",
    "cracked-screen-wait",
    "battery-last-longer",
    "local-parts",
]
ROOT = Path(__file__).resolve().parents[2]


def entries() -> list[dict]:
    return json.loads(import_blog.DATA.read_text(encoding="utf-8"))


def test_the_five_original_posts_keep_their_web_addresses():
    assert [entry["slug"] for entry in entries()] == ORIGINAL


def test_every_entry_is_ready_for_google():
    for entry in entries():
        assert 0 < len(entry["metaDescription"]) <= 160, entry["slug"]
        assert entry["imageAlt"].strip() and entry["body"].strip(), entry["slug"]
        # the picture must really ship with the website
        assert (ROOT / "frontend" / "public" / entry["image"].lstrip("/")).is_file(), entry["slug"]


def test_related_services_are_real_service_pages():
    pages = (ROOT / "frontend" / "src" / "data" / "servicePages.js").read_text(encoding="utf-8")
    real = set(re.findall(r"slug: '([a-z-]+)'", pages))
    for entry in entries():
        assert entry["relatedService"] in real | {""}, entry["slug"]


def test_import_puts_all_posts_on_the_public_blog_in_order(client):
    added, skipped = client.portal.call(import_blog.import_posts)
    assert added == ORIGINAL and skipped == []
    listed = client.get(f"{API}/blog").json()
    assert [post["slug"] for post in listed] == ORIGINAL  # first = newest, as on the old site
    one = client.get(f"{API}/blog/battery-signs").json()
    assert one["relatedService"] == "battery-replacement" and one["author"] == "FixZeno"
    assert one["image"] == "/images/blog/foldable.jpg" and one["bodyHtml"].startswith("<p>")
    assert "<script" not in one["bodyHtml"]


def test_import_twice_adds_nothing_and_keeps_the_owners_edits(client, admin):
    client.portal.call(import_blog.import_posts)
    mine = client.get(f"{API}/blog/local-parts").json()
    client.patch(
        f"{ADMIN_BLOG}/{mine['id']}", json={"title": "Changed by the owner"}, headers=admin
    )
    client.delete(
        f"{ADMIN_BLOG}/{client.get(f'{API}/blog/phone-got-wet').json()['id']}", headers=admin
    )

    added, skipped = client.portal.call(import_blog.import_posts)
    # a deleted post comes back (it is simply missing); an edited one is left alone
    assert added == ["phone-got-wet"]
    assert skipped == ORIGINAL[1:]
    assert client.get(f"{API}/blog/local-parts").json()["title"] == "Changed by the owner"
    assert len(client.get(f"{API}/blog").json()) == 5


def test_a_moved_address_is_not_added_a_second_time(client, admin):
    client.portal.call(import_blog.import_posts)
    mine = client.get(f"{API}/blog/local-parts").json()
    client.patch(f"{ADMIN_BLOG}/{mine['id']}", json={"slug": "our-parts"}, headers=admin)
    added, skipped = client.portal.call(import_blog.import_posts)
    assert added == [] and "local-parts" in skipped
