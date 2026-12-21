"""Pages that are not part of the API: /blog, /blog/<slug> and /sitemap.xml.

nginx hands these three addresses to the backend (and falls back to the plain built files if the
backend does not answer), so a visitor or a search engine gets the page's own tags in the raw HTML.
"""

import re
from datetime import datetime
from xml.sax.saxutils import escape

from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse, RedirectResponse, Response

from app import blog, database, rules, seo_pages

router = APIRouter(include_in_schema=False)
GET_HEAD = ["GET", "HEAD"]  # search engines and uptime checks also ask with HEAD
NO_CACHE = {"Cache-Control": "no-cache"}  # the page changes when the owner edits a post


def _page(content: str, status: int = 200) -> HTMLResponse:
    return HTMLResponse(content, status_code=status, headers=NO_CACHE)


def _need_database() -> None:
    if not database.ready:  # nginx then shows the plain built page instead
        raise HTTPException(503, "Please try again in a moment.")


@router.api_route("/blog", methods=GET_HEAD)
async def blog_list():
    return _page(seo_pages.list_page())


@router.api_route("/blog/", methods=GET_HEAD)
async def blog_list_slash():
    return RedirectResponse("/blog", status_code=301)


@router.api_route("/blog/{slug}", methods=GET_HEAD)
async def blog_post(slug: str):
    _need_database()
    live = {"status": "published", "publishedAt": {"$lte": rules.utcnow()}}
    if re.fullmatch(blog.SLUG_PATTERN, slug):
        found = await database.db.blog_posts.find_one({**live, "slug": slug})
        if found:
            return _page(seo_pages.post_page(found))
        moved = await database.db.blog_posts.find_one({**live, "previousSlugs": slug}, ["slug"])
        if moved:  # the post has a new address: tell search engines, they pass the ranking on
            return RedirectResponse(f"/blog/{moved['slug']}", status_code=301)
    return _page(seo_pages.not_found_page(), status=404)


@router.api_route("/blog/{slug}/", methods=GET_HEAD)
async def blog_post_slash(slug: str):
    return RedirectResponse(f"/blog/{slug}", status_code=301)


@router.api_route("/sitemap.xml", methods=GET_HEAD)
async def sitemap():
    """The sitemap made when the website was built, plus every published post (with the date it
    last changed). The built one has every other page, so this never has to list them."""
    _need_database()
    try:
        xml = seo_pages.built_page("sitemap.xml")
    except HTTPException:
        raise HTTPException(404, "Not found.") from None
    base = seo_pages.site()
    query = {"status": "published", "publishedAt": {"$lte": rules.utcnow()}}
    found = database.db.blog_posts.find(query, ["slug", "updatedAt", "publishedAt"])
    dates: dict[str, datetime] = {}
    async for post in found:
        dates[post["slug"]] = post.get("updatedAt") or post["publishedAt"]

    def entry(url: str, day: datetime | None) -> str:
        lastmod = f"<lastmod>{day.date().isoformat()}</lastmod>" if day else ""
        return f"  <url><loc>{escape(url)}</loc>{lastmod}</url>\n"

    if dates:  # the blog list page changed when its newest post did
        newest = max(dates.values())
        xml = xml.replace(
            f"<loc>{base}/blog</loc>",
            f"<loc>{base}/blog</loc><lastmod>{newest.date().isoformat()}</lastmod>",
            1,
        )
    posts = "".join(entry(f"{base}/blog/{slug}", day) for slug, day in sorted(dates.items()))
    xml = xml.replace("</urlset>", f"{posts}</urlset>", 1)
    return Response(xml, media_type="application/xml", headers=NO_CACHE)
