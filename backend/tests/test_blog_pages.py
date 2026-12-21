"""/blog, /blog/<slug> and /sitemap.xml: the search-engine tags must be in the raw HTML."""

import json
import re
from datetime import timedelta

from conftest import FRONTEND
from test_blog import ADMIN_BLOG, photo, post, publish

from app.rules import utcnow

SITE = "https://www.fixzeno.co.uk"


def json_ld(html: str) -> list[dict]:
    blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
    return [json.loads(b) for b in blocks]


def tag(html: str, pattern: str) -> list[str]:
    return re.findall(pattern, html)


def test_a_post_page_has_its_own_tags_in_the_raw_html(client, admin):
    link = client.post(f"{ADMIN_BLOG}/image", files={"file": ("a", photo())}, headers=admin)
    made = post(
        client,
        admin,
        title='Wet phone: "dry" it </script> now',
        slug="wet-phone",
        metaDescription='What to do & what not to do. <b>"Fast"</b>',
        image=link.json()["link"],
        imageAlt="A phone in rice",
        author="Sam Taylor",
        body="Switch it **off**.",
    )
    assert publish(client, admin, made["id"]).status_code == 200

    response = client.get("/blog/wet-phone")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
    page = response.text
    assert page.count("<title>") == 1 and "Doorstep Phone Repair" not in page
    title = "Wet phone: &quot;dry&quot; it &lt;/script&gt; now — FixZeno"
    assert f"<title>{title}</title>" in page
    description = "What to do &amp; what not to do. &lt;b&gt;&quot;Fast&quot;&lt;/b&gt;"
    assert f'<meta name="description" content="{description}" />' in page
    assert tag(page, r'<link rel="canonical" href="([^"]*)"') == [f"{SITE}/blog/wet-phone"]
    assert tag(page, r'property="og:url" content="([^"]*)"') == [f"{SITE}/blog/wet-phone"]
    assert tag(page, r'property="og:type" content="([^"]*)"') == ["article"]
    assert tag(page, r'property="og:title" content="([^"]*)"') == [title]
    assert tag(page, r'property="og:description" content="([^"]*)"') == [description]
    assert tag(page, r'name="twitter:card"') == ['name="twitter:card"']
    # the featured picture, as a full address: not the website's generic picture
    image = tag(page, r'property="og:image" content="([^"]*)"')
    assert len(image) == 1 and image[0].startswith("http://testserver/files/")
    assert image[0].endswith(".webp")
    assert re.search(r'property="article:published_time" content="20\d\d-', page)

    data = {block["@type"]: block for block in json_ld(page)}
    assert set(data) == {"LocalBusiness", "Article", "BreadcrumbList"}
    article = data["Article"]
    assert (
        article["headline"] == 'Wet phone: "dry" it </script> now'
    )  # a real quote, not a broken tag
    assert article["author"] == {"@type": "Person", "name": "Sam Taylor"}
    assert article["image"] == image
    assert article["mainEntityOfPage"]["@id"] == f"{SITE}/blog/wet-phone"
    assert article["datePublished"] and article["dateModified"]
    assert article["publisher"]["logo"]["url"] == f"{SITE}/images/brand/logo.webp"
    crumbs = data["BreadcrumbList"]["itemListElement"]
    assert [c["name"] for c in crumbs] == ["Home", "Blog", 'Wet phone: "dry" it </script> now']
    assert [c["item"] for c in crumbs] == [f"{SITE}/", f"{SITE}/blog", f"{SITE}/blog/wet-phone"]
    assert "</script> now" not in page.split("</head>")[0].replace("&lt;/script&gt;", "")

    # the text for readers that don't run scripts, and the website itself still starts
    assert "<noscript><h1>" in page and "<strong>off</strong>" in page
    assert '<script type="module" crossorigin src="/assets/index-abc.js">' in page
    assert client.head("/blog/wet-phone").status_code == 200


def test_picture_and_author_fall_back(client, admin):
    plain = post(client, admin, slug="plain")
    publish(client, admin, plain["id"])
    page = client.get("/blog/plain").text
    assert tag(page, r'property="og:image" content="([^"]*)"') == [
        f"{SITE}/images/home/hero-repair.webp"
    ]
    article = next(b for b in json_ld(page) if b["@type"] == "Article")
    assert article["author"] == {"@type": "Organization", "name": "FixZeno"}
    assert "<title>Is your phone wet? — FixZeno</title>" in page  # no meta title: "title — FixZeno"

    bundled = post(
        client, admin, title="Bundled", image="/images/blog/camera-ring.jpg", imageAlt="Ring"
    )
    publish(client, admin, bundled["id"], metaTitle="My own title")
    page = client.get(f"/blog/{bundled['slug']}").text
    assert "<title>My own title</title>" in page  # a meta title is used as it is
    assert tag(page, r'property="og:image" content="([^"]*)"') == [
        f"{SITE}/images/blog/camera-ring.jpg"
    ]


def test_missing_draft_and_scheduled_posts_are_a_real_404(client, admin):
    draft = post(client, admin, slug="still-draft")
    later = post(client, admin, slug="next-week")
    publish(client, admin, later["id"], publishedAt=(utcnow() + timedelta(days=3)).isoformat())
    for slug in (draft["slug"], "next-week", "never-existed", "Bad_Slug!"):
        response = client.get(f"/blog/{slug}")
        assert response.status_code == 404, slug
        assert "<title>Page not found — FixZeno</title>" in response.text
        assert tag(response.text, r'<meta name="robots" content="([^"]*)"') == ["noindex"]
        assert "canonical" not in response.text and "Article" not in response.text
        assert '<div id="root">' in response.text  # the website still starts and shows its own 404
    assert client.head("/blog/never-existed").status_code == 404


def test_a_moved_post_redirects_with_301(client, admin):
    made = post(client, admin, slug="first-address")
    publish(client, admin, made["id"])
    client.patch(f"{ADMIN_BLOG}/{made['id']}", json={"slug": "second-address"}, headers=admin)
    moved = client.get("/blog/first-address", follow_redirects=False)
    assert moved.status_code == 301 and moved.headers["location"] == "/blog/second-address"
    assert client.get("/blog/first-address").status_code == 200  # followed to the new page
    # trailing slashes lead to the one address
    slash = client.get("/blog/second-address/", follow_redirects=False)
    assert slash.status_code == 301 and slash.headers["location"] == "/blog/second-address"
    assert client.get("/blog/", follow_redirects=False).headers["location"] == "/blog"
    # an unpublished post's old address is gone, not redirected
    client.patch(f"{ADMIN_BLOG}/{made['id']}", json={"status": "draft"}, headers=admin)
    assert client.get("/blog/first-address", follow_redirects=False).status_code == 404


def test_the_blog_list_page_has_its_own_tags(client):
    page = client.get("/blog").text
    assert "<title>Repair Tips — FixZeno Manchester</title>" in page
    assert "keeping your phone healthy" in tag(page, r'name="description" content="([^"]*)"')[0]
    assert tag(page, r'<link rel="canonical" href="([^"]*)"') == [f"{SITE}/blog"]
    assert tag(page, r'property="og:url" content="([^"]*)"') == [f"{SITE}/blog"]
    assert tag(page, r'property="og:type" content="([^"]*)"') == ["website"]
    assert tag(page, r'property="og:image" content="([^"]*)"') == [
        f"{SITE}/images/home/hero-repair.webp"
    ]
    crumbs = next(b for b in json_ld(page) if b["@type"] == "BreadcrumbList")
    assert [c["name"] for c in crumbs["itemListElement"]] == ["Home", "Blog"]
    assert client.head("/blog").status_code == 200


def test_the_sitemap_lists_published_posts_and_keeps_the_other_pages(client, admin):
    plain = client.get("/sitemap.xml")
    assert plain.status_code == 200 and plain.headers["content-type"].startswith("application/xml")
    assert plain.text.count("<loc>") == 3 and "lastmod" not in plain.text

    shown = post(client, admin, slug="shown-post")
    post(client, admin, slug="hidden-draft")
    future = post(client, admin, slug="scheduled-post")
    publish(client, admin, shown["id"])
    publish(client, admin, future["id"], publishedAt=(utcnow() + timedelta(days=3)).isoformat())

    xml = client.get("/sitemap.xml").text
    locs = tag(xml, r"<loc>([^<]*)</loc>")
    assert locs == [
        f"{SITE}/",
        f"{SITE}/blog",
        f"{SITE}/services/screen-repair",
        f"{SITE}/blog/shown-post",
    ]
    today = utcnow().date().isoformat()
    assert f"<url><loc>{SITE}/blog/shown-post</loc><lastmod>{today}</lastmod></url>" in xml
    assert (
        f"<loc>{SITE}/blog</loc><lastmod>{today}</lastmod>" in xml
    )  # the list changed with its newest post
    assert xml.count("<lastmod>") == 2 and xml.strip().endswith("</urlset>")
    assert client.head("/sitemap.xml").status_code == 200


def test_sitemap_is_404_when_the_website_was_not_built(client):
    (FRONTEND / "sitemap.xml").rename(FRONTEND / "sitemap.off")
    try:
        assert client.get("/sitemap.xml").status_code == 404
    finally:
        (FRONTEND / "sitemap.off").rename(FRONTEND / "sitemap.xml")


def test_pages_are_read_through_the_current_release_link(tmp_path, monkeypatch):
    """On the server the app runs from releases/<time>/backend, and <base>/current moves to each
    new release. The page must come from what "current" holds now, not from an older release."""
    import os

    from app import seo_pages
    from app.config import get_settings

    base = tmp_path / "fixzeno"
    for folder, script in (("releases/one/frontend", "OLD"), ("current/frontend", "NEW")):
        (base / folder).mkdir(parents=True)
        (base / folder / "index.html").write_text(f"<b>{script}-1</b>", encoding="utf-8")
    (base / "releases/one/backend").mkdir(parents=True)

    monkeypatch.setattr(get_settings(), "frontend_dir", "")
    monkeypatch.setattr(seo_pages, "BACKEND_FOLDER", base / "releases/one/backend")
    assert seo_pages.built_page() == "<b>NEW-1</b>"

    # a newer release is switched in while this process keeps running: it is read again at once
    page = base / "current/frontend/index.html"
    page.write_text("<b>NEW-2</b>", encoding="utf-8")
    # a clock tick can be coarse, so make the new time clearly later
    later = page.stat().st_mtime_ns + 1_000_000_000
    os.utime(page, ns=(later, later))
    assert seo_pages.built_page() == "<b>NEW-2</b>"
