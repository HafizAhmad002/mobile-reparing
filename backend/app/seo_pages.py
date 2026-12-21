"""Blog pages with their own search-engine tags in the raw HTML.

The website is one built `index.html` that React fills in. Google (and WhatsApp, Facebook…) read
the raw file first, so for /blog and /blog/<slug> the server hands out that same file with the
page's own title, description, address, picture and structured data already in it. React then
starts as usual and changes the same tags itself, so the two always agree. Nothing here needs a
rebuild: a post published in Admin is correct in the raw HTML straight away.
"""

import html
import json
import re
from datetime import datetime
from pathlib import Path

from fastapi import HTTPException

from app import files
from app.config import get_settings

BACKEND_FOLDER = Path(__file__).resolve().parent.parent
# The same words as pages/Blog.jsx (the page changes the tags to these when it starts)
BLOG_TITLE = "Repair Tips — FixZeno Manchester"
BLOG_DESCRIPTION = (
    "Simple, honest tips on screens, batteries, water damage and keeping your phone healthy."
)
NOT_FOUND_TITLE = "Page not found — FixZeno"
DEFAULT_IMAGE = "/images/home/hero-repair.webp"
LOGO = "/images/brand/logo.webp"

_template_cache: dict[tuple[Path, int], str] = {}


def site() -> str:
    """The website's own address (no slash at the end): what canonical links and the sitemap use."""
    return get_settings().frontend_url.rstrip("/")


def frontend_folder() -> Path:
    """Where the built website is. On the server it sits next to the backend; on your own computer
    it is the `dist` folder made by `npm run build`. FRONTEND_DIR overrides both."""
    chosen = get_settings().frontend_dir
    if chosen:
        path = Path(chosen)
        return path if path.is_absolute() else BACKEND_FOLDER / path
    built = BACKEND_FOLDER.parent / "frontend" / "dist"
    if built.is_dir():
        return built
    # On the server this process runs from <base>/releases/<time>/backend, and <base>/current is a
    # link that moves to each new release. Read the website through that link, so a page never
    # carries the script files of an older release.
    if BACKEND_FOLDER.parent.parent.name == "releases":
        current = BACKEND_FOLDER.parent.parent.parent / "current" / "frontend"
        if current.is_dir():
            return current
    return BACKEND_FOLDER.parent / "frontend"


def built_page(name: str = "index.html") -> str:
    """A file of the built website as text. Read again whenever the file changes (a new release)."""
    path = frontend_folder() / name
    try:
        key = (path.resolve(), path.stat().st_mtime_ns)
    except OSError:
        raise HTTPException(503, "The website files are not here.") from None
    if key not in _template_cache:
        _template_cache.clear()
        _template_cache[key] = path.read_text(encoding="utf-8")
    return _template_cache[key]


def absolute(link: str) -> str:
    """A picture link as a full address: uploads come from the API, the others from the website."""
    if link.startswith("http"):
        return link
    return files.url(link) if link.startswith("/files/") else f"{site()}{link}"


def _attr(text: str) -> str:
    return html.escape(text, quote=True)


def _json(data: dict) -> str:
    """JSON for a <script> tag. "<" is escaped so no text can close the tag early."""
    return json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")


def _iso(moment: datetime | None) -> str:
    return moment.replace(microsecond=0).isoformat() if moment else ""


def with_tags(
    page: str,
    *,
    title: str,
    description: str = "",
    url: str = "",
    image: str = "",
    kind: str = "website",
    data: list[dict] | None = None,
    extra_meta: list[str] | None = None,
    noindex: bool = False,
    body_html: str = "",
) -> str:
    """The built index.html with this page's tags in it (the generic ones are taken out first)."""
    page = re.sub(
        r"<title>[\s\S]*?</title>", lambda _: f"<title>{_attr(title)}</title>", page, count=1
    )
    if description:
        tag = f'<meta name="description" content="{_attr(description)}" />'
        page = re.sub(
            r'<meta\s+name="description"\s+content="[^"]*"\s*/?>', lambda _: tag, page, count=1
        )
    # Out with every address / sharing tag the generic page has, so none is there twice
    for pattern in (
        r'<link\s+rel="canonical"[^>]*>',
        r'<meta\s+property="(?:og|article):[a-z_:]+"[^>]*>',
        r'<meta\s+name="(?:twitter:[a-z:]+|robots)"[^>]*>',
        r'<script type="application/ld\+json" data-jsonld="[^"]*">[\s\S]*?</script>',
    ):
        page = re.sub(r"[ \t]*" + pattern + r"[ \t]*\n?", "", page)

    tags = []
    if url:
        tags.append(f'<link rel="canonical" href="{_attr(url)}" />')
    tags += [
        f'<meta property="og:type" content="{kind}" />',
        '<meta property="og:site_name" content="FixZeno" />',
        f'<meta property="og:title" content="{_attr(title)}" />',
    ]
    if url:
        tags.append(f'<meta property="og:url" content="{_attr(url)}" />')
    if description:
        tags.append(f'<meta property="og:description" content="{_attr(description)}" />')
    if image:
        tags.append(f'<meta property="og:image" content="{_attr(image)}" />')
    tags += extra_meta or []
    tags.append('<meta name="twitter:card" content="summary_large_image" />')
    if noindex:
        tags.append('<meta name="robots" content="noindex" />')
    tags += [f'<script type="application/ld+json">{_json(item)}</script>' for item in data or []]

    page = re.sub(
        r"[ \t]*</head>", lambda _: "".join(f"    {t}\n" for t in tags) + "  </head>", page, count=1
    )
    if body_html:  # for readers that don't run scripts; React replaces the page when it starts
        page = page.replace(
            '<div id="root"></div>', f'<div id="root"></div><noscript>{body_html}</noscript>', 1
        )
    return page


def breadcrumbs(*items: tuple[str, str]) -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": i, "name": name, "item": url}
            for i, (name, url) in enumerate(items, 1)
        ],
    }


def list_page() -> str:
    base = site()
    return with_tags(
        built_page(),
        title=BLOG_TITLE,
        description=BLOG_DESCRIPTION,
        url=f"{base}/blog",
        image=f"{base}{DEFAULT_IMAGE}",
        data=[breadcrumbs(("Home", f"{base}/"), ("Blog", f"{base}/blog"))],
    )


def post_page(post: dict) -> str:
    """One published post (a document from the database)."""
    base = site()
    url = f"{base}/blog/{post['slug']}"
    title = (
        post.get("metaTitle") or f"{post['title']} — FixZeno"
    )  # the same rule as pages/BlogPost.jsx
    image = absolute(post["image"]) if post.get("image") else f"{base}{DEFAULT_IMAGE}"
    published, modified = _iso(post.get("publishedAt")), _iso(post.get("updatedAt"))
    author = post.get("author") or "FixZeno"
    article = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": post["title"],
        "description": post["metaDescription"],
        "image": [image],
        "datePublished": published,
        "dateModified": modified or published,
        "author": {"@type": "Organization" if author == "FixZeno" else "Person", "name": author},
        "publisher": {
            "@type": "Organization",
            "name": "FixZeno",
            "logo": {"@type": "ImageObject", "url": f"{base}{LOGO}"},
        },
        "mainEntityOfPage": {"@type": "WebPage", "@id": url},
    }
    extra = [f'<meta property="article:published_time" content="{_attr(published)}" />']
    if modified:
        extra.append(f'<meta property="article:modified_time" content="{_attr(modified)}" />')
    return with_tags(
        built_page(),
        title=title,
        description=post["metaDescription"],
        url=url,
        image=image,
        kind="article",
        data=[
            article,
            breadcrumbs(("Home", f"{base}/"), ("Blog", f"{base}/blog"), (post["title"], url)),
        ],
        extra_meta=extra,
        body_html=f"<h1>{html.escape(post['title'])}</h1>{post.get('bodyHtml', '')}",
    )


def not_found_page() -> str:
    """The website itself (it shows "Page not found"); the server answers 404 with it."""
    return with_tags(
        built_page(), title=NOT_FOUND_TITLE, description="This page does not exist.", noindex=True
    )
