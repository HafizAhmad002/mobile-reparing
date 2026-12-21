"""The blog. `admin_router` is for the owner (login needed); `router` is open to every visitor and
only ever shows posts that are published."""

import re
import secrets
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import RedirectResponse
from pymongo.errors import DuplicateKeyError

from app import blog, database, files, rules, schemas
from app.security import admin_user

router = APIRouter(prefix="/blog", tags=["blog"])
admin_router = APIRouter(prefix="/admin/blog", tags=["admin"], dependencies=[Depends(admin_user)])

MAX_PREVIOUS_SLUGS = 20
# Patch field -> name in the database
FIELDS = {
    "title": "title",
    "slug": "slug",
    "meta_title": "metaTitle",
    "meta_description": "metaDescription",
    "excerpt": "excerpt",
    "body": "body",
    "category": "category",
    "image": "image",
    "image_alt": "imageAlt",
    "related_service": "relatedService",
    "status": "status",
    "published_at": "publishedAt",
    "author": "author",
}
LIST_FIELDS = [
    "title", "slug", "excerpt", "category", "minutes", "image", "imageAlt", "relatedService",
    "status", "publishedAt", "updatedAt", "author",
]  # fmt: skip


def _view(document: dict, *, full: bool, admin: bool) -> dict:
    """A post as sent to the website. The list leaves out the long text."""
    result = database.out(document)
    result["image"] = blog.image_url(result.get("image", ""))
    if not full:
        result = {key: result.get(key) for key in ["id", *LIST_FIELDS]}
    if not admin:
        for key in ("body", "previousSlugs", "status", "createdAt"):
            result.pop(key, None)
    return result


def _live() -> dict:
    """What a visitor may see: published, and its date is not in the future."""
    return {"status": "published", "publishedAt": {"$lte": rules.utcnow()}}


def _aware(moment: datetime) -> datetime:
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)


async def _check_slug(slug: str, own_id: str | None = None) -> None:
    """A web address can't be used by two posts, or be an old address of another post."""
    where: dict = {"$or": [{"slug": slug}, {"previousSlugs": slug}]}
    if own_id:
        where["_id"] = {"$ne": own_id}
    if await database.db.blog_posts.find_one(where, ["_id"]):
        raise HTTPException(409, "Another post already uses that web address. Please change it.")


async def _free_slug(base: str) -> str:
    """The title's own address, or the first one of base-2, base-3 … that is free."""
    for number in range(1, 100):
        slug = base if number == 1 else f"{base[: blog.MAX_SLUG - 4]}-{number}".strip("-")
        try:
            await _check_slug(slug)
        except HTTPException:
            continue
        return slug
    raise HTTPException(409, "Please type a web address for this post.")


def _ready(post: dict) -> None:
    """What a post needs before visitors can see it."""
    if not post["body"].strip():
        raise HTTPException(422, "Write the article before publishing.")
    if not post["metaDescription"].strip():
        raise HTTPException(422, "Add a meta description (for Google) before publishing.")
    if post["image"] and not post["imageAlt"].strip():
        raise HTTPException(422, "Describe the picture (alt text) before publishing.")


def apply_changes(post: dict, changes: dict) -> dict:
    """The post with the changes on top, checked, with the HTML made from the Markdown."""
    post = {**post, **changes}
    if "image" in changes:
        post["image"] = blog.image_link(changes["image"])
        if not post["image"] and "imageAlt" not in changes:
            post["imageAlt"] = ""
    if post["image"] and not post["imageAlt"].strip():
        raise HTTPException(422, "Describe the picture (alt text) for Google and screen readers.")
    if "body" in changes:
        post["bodyHtml"] = blog.render_markdown(post["body"])
        post["minutes"] = blog.reading_minutes(post["body"])
    if "publishedAt" in changes:
        post["publishedAt"] = _aware(changes["publishedAt"])
    if post["status"] == "published":
        _ready(post)
        post["publishedAt"] = post.get("publishedAt") or rules.utcnow()
    return post


def blank_post(title: str, slug: str) -> dict:
    """A new, empty draft. Also used by the one-off import of the first posts."""
    now = rules.utcnow()
    return {
        "_id": f"post-{secrets.token_hex(4)}",
        "title": title,
        "slug": slug,
        "previousSlugs": [],
        "metaTitle": "",
        "metaDescription": "",
        "excerpt": "",
        "body": "",
        "bodyHtml": "",
        "minutes": 1,
        "category": "",
        "image": "",
        "imageAlt": "",
        "relatedService": "",
        "status": "draft",
        "publishedAt": None,
        "author": "FixZeno",
        "createdAt": now,
        "updatedAt": now,
    }


def _changes_from(patch: schemas.BlogPostPatch) -> dict:
    sent = patch.model_dump(exclude_unset=True)
    return {FIELDS[key]: value for key, value in sent.items() if value is not None}


# ---------------------------------------------------------------- owner


@admin_router.get("")
async def list_posts():
    found = database.db.blog_posts.find({}, ["_id", *LIST_FIELDS]).sort("updatedAt", -1)
    return [_view(post, full=False, admin=True) async for post in found]


@admin_router.post("/preview")
async def preview(data: schemas.BlogPreview):
    """The article as visitors will read it: the same Markdown -> clean HTML step as saving."""
    return {"html": await run_in_threadpool(blog.render_markdown, data.body)}


@admin_router.post("/image", status_code=201)
async def upload_image(file: UploadFile):
    """The featured picture: any JPEG, PNG or WebP photo, saved as a WebP at most 1600 px wide."""
    content = await file.read(blog.MAX_UPLOAD + 1)
    if len(content) > blog.MAX_UPLOAD:
        raise HTTPException(422, f"That picture is too big (max {blog.MAX_UPLOAD // files.MB} MB).")
    webp = await run_in_threadpool(blog.to_webp, content)
    link = await files.save_bytes(webp, "image/webp")
    return {"link": link, "url": files.url(link)}


@admin_router.delete("/image")
async def remove_unsaved_image(link: str):
    """For a picture that was uploaded but not saved with a post (cancelled or replaced)."""
    name = link.rsplit("/", 1)[-1]
    if not link.startswith("/files/") or not files.path_of(name):
        raise HTTPException(422, "That is not an uploaded picture.")
    if await database.db.blog_posts.find_one({"image": link}, ["_id"]):
        raise HTTPException(409, "That picture is used by a post.")
    files.delete(link)
    return {"deleted": True}


@admin_router.get("/{post_id}")
async def get_post(post_id: str):
    found = await database.db.blog_posts.find_one({"_id": post_id})
    if not found:
        raise HTTPException(404, "Post not found.")
    return _view(found, full=True, admin=True)


@admin_router.post("", status_code=201)
async def add_post(data: schemas.NewBlogPost):
    changes = _changes_from(data)
    slug = changes.get("slug") or blog.slugify(data.title)
    if not slug:
        raise HTTPException(422, "Please type a web address for this post.")
    if changes.get("slug"):
        await _check_slug(slug)
    else:
        slug = await _free_slug(slug)
    post = apply_changes(blank_post(data.title, slug), {**changes, "slug": slug})
    try:
        await database.db.blog_posts.insert_one(post)
    except DuplicateKeyError:
        raise HTTPException(409, "Another post already uses that web address.") from None
    return _view(post, full=True, admin=True)


@admin_router.patch("/{post_id}")
async def update_post(post_id: str, patch: schemas.BlogPostPatch):
    """A new web address on a post that was published keeps the old one working (a 301 redirect)."""
    found = await database.db.blog_posts.find_one({"_id": post_id})
    if not found:
        raise HTTPException(404, "Post not found.")
    changes = _changes_from(patch)
    if changes.get("slug") == "":
        del changes["slug"]  # an address can't be empty: leave it as it is
    post = apply_changes(found, changes)

    if post["slug"] != found["slug"]:
        await _check_slug(post["slug"], post_id)
        old = [s for s in found.get("previousSlugs", []) if s != post["slug"]]
        if found.get("publishedAt"):  # it was public once, so the old address may be linked to
            old.append(found["slug"])
        post["previousSlugs"] = old[-MAX_PREVIOUS_SLUGS:]
    post["updatedAt"] = rules.utcnow()

    try:
        await database.db.blog_posts.replace_one({"_id": post_id}, post)
    except DuplicateKeyError:
        raise HTTPException(409, "Another post already uses that web address.") from None
    if post["image"] != found.get("image"):
        files.delete(found.get("image"))
    return _view(post, full=True, admin=True)


@admin_router.delete("/{post_id}")
async def delete_post(post_id: str):
    found = await database.db.blog_posts.find_one_and_delete({"_id": post_id})
    if not found:
        raise HTTPException(404, "Post not found.")
    files.delete(found.get("image"))
    return {"deleted": True}


# ---------------------------------------------------------------- visitors


@router.get("")
async def published_posts():
    """Newest first. Only the short parts: the article itself comes with one post."""
    fields = ["_id", *LIST_FIELDS, "metaDescription"]
    found = database.db.blog_posts.find(_live(), fields).sort("publishedAt", -1)
    posts = []
    async for post in found:
        item = _view(post, full=False, admin=False)
        # a card needs some text: without a summary, the meta description is shown
        item["excerpt"] = item["excerpt"] or post.get("metaDescription", "")
        posts.append(item)
    return posts


@router.get("/{slug}")
async def published_post(slug: str):
    found = await database.db.blog_posts.find_one({**_live(), "slug": slug})
    if found:
        return _view(found, full=True, admin=False)
    if re.fullmatch(blog.SLUG_PATTERN, slug):  # an old address of a post that has moved
        moved = await database.db.blog_posts.find_one({**_live(), "previousSlugs": slug}, ["slug"])
        if moved:
            return RedirectResponse(f"/api/blog/{moved['slug']}", status_code=301)
    raise HTTPException(404, "Post not found.")
