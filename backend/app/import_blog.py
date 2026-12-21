"""Put the first blog posts (backend/data/blog_posts.json) into the database.

    python -m app.import_blog

Safe to run again: a post whose web address already exists is skipped, never changed, so edits
made in the admin panel are never overwritten.
"""

import asyncio
import json
import sys
from datetime import timedelta
from pathlib import Path

from pymongo.errors import DuplicateKeyError

from app import database, rules
from app.routes.blog import apply_changes, blank_post

DATA = Path(__file__).resolve().parent.parent / "data" / "blog_posts.json"
# JSON name -> name in the database
FIELDS = {
    "title": "title",
    "slug": "slug",
    "category": "category",
    "image": "image",
    "imageAlt": "imageAlt",
    "excerpt": "excerpt",
    "metaDescription": "metaDescription",
    "relatedService": "relatedService",
    "body": "body",
}


def load_posts() -> list[dict]:
    return json.loads(DATA.read_text(encoding="utf-8"))


def build(entry: dict, published_at) -> dict:
    """One finished, published post (checked by the same rules as the admin panel)."""
    post = blank_post(entry["title"], entry["slug"])
    changes = {FIELDS[key]: value for key, value in entry.items() if key in FIELDS}
    changes.update(status="published", publishedAt=published_at)
    return apply_changes(post, changes)


async def import_posts() -> tuple[list[str], list[str]]:
    """Returns (added slugs, skipped slugs). The first post in the file is the newest."""
    added: list[str] = []
    skipped: list[str] = []
    now = rules.utcnow()
    for number, entry in enumerate(load_posts()):
        slug = entry["slug"]
        taken = {"$or": [{"slug": slug}, {"previousSlugs": slug}]}
        if await database.db.blog_posts.find_one(taken, ["_id"]):
            skipped.append(slug)
            continue
        # no original dates exist: one day apart keeps the original order in the list
        post = build(entry, now - timedelta(days=number + 1))
        try:
            await database.db.blog_posts.insert_one(post)
        except DuplicateKeyError:
            skipped.append(slug)
            continue
        added.append(slug)
    return added, skipped


async def main() -> None:
    await database.connect()
    try:
        added, skipped = await import_posts()
    finally:
        await database.close()
    print(f"Added {len(added)}: {', '.join(added) or '-'}")
    print(f"Skipped (already there) {len(skipped)}: {', '.join(skipped) or '-'}")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except database.DatabaseSetupError as problem:
        sys.exit(str(problem))
