"""All files live on the server's disk. MongoDB stores only a link such as "/files/ab12….jpg".

The API sends the full link (BACKEND_URL + that), so the website can use it directly in
<img> and <video>. The names are long and random, so a link can't be guessed. Anyone who is
given a link can open it.
"""

import base64
import binascii
import re
import secrets
from pathlib import Path

from fastapi import HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.config import get_settings

MB = 1024 * 1024
MAX_IMAGE = 5 * MB
MAX_VIDEO = 50 * MB
BACKEND_FOLDER = Path(__file__).resolve().parent.parent

EXTENSIONS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/heic": ".heic",
    "video/mp4": ".mp4",
    "video/quicktime": ".mov",
    "video/webm": ".webm",
}
CONTENT_TYPES = {extension: kind for kind, extension in EXTENSIONS.items()}
PICTURE_TYPES = ("image/jpeg", "image/png", "image/webp")
_NAME = re.compile(r"[0-9a-f]{48}\.(jpg|png|webp|gif|heic|mp4|mov|webm)")


def folder() -> Path:
    """UPLOAD_DIR. A relative path starts at the backend folder, wherever the app is run from."""
    path = Path(get_settings().upload_dir)
    return path if path.is_absolute() else BACKEND_FOLDER / path


def path_of(name: str) -> Path | None:
    """Only names we made ourselves, so nothing outside the folder can ever be reached."""
    return folder() / name if _NAME.fullmatch(name) else None


def url(link: str | None) -> str | None:
    """ "/files/x.jpg" (saved in MongoDB) -> the full address the website uses."""
    if not link:
        return link
    return f"{get_settings().backend_url.rstrip('/')}{link}"


def file_type(head: bytes) -> str | None:
    """The real type from the file's first bytes. What the browser claims is not trusted."""
    if head.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if head.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp"
    if head.startswith(b"\x1a\x45\xdf\xa3"):
        return "video/webm"
    if head[4:8] == b"ftyp":
        brand = head[8:12]
        if brand in (b"heic", b"heix", b"mif1", b"msf1"):
            return "image/heic"
        return "video/quicktime" if brand == b"qt  " else "video/mp4"
    return None


def _new_file(content_type: str) -> tuple[str, Path]:
    """Returns (link, path) for a file that does not exist yet."""
    name = secrets.token_hex(24) + EXTENSIONS[content_type]
    folder().mkdir(parents=True, exist_ok=True)
    return f"/files/{name}", folder() / name


async def save_upload(upload: UploadFile, name: str) -> tuple[str, str, int]:
    """Save a photo or video piece by piece. Returns (link, content type, size)."""
    chunk = await upload.read(MB)
    content_type = file_type(chunk[:16])
    if not content_type:
        raise HTTPException(422, f"{name} is not a photo or video we can accept.")
    limit = MAX_VIDEO if content_type.startswith("video/") else MAX_IMAGE

    link, path = _new_file(content_type)
    size = 0
    try:
        with path.open("wb") as target:
            while chunk:
                size += len(chunk)
                if size > limit:
                    raise HTTPException(422, f"{name} is too big (max {limit // MB} MB).")
                await run_in_threadpool(target.write, chunk)
                chunk = await upload.read(MB)
    except BaseException:
        path.unlink(missing_ok=True)  # never leave half a file behind
        raise
    return link, content_type, size


async def save_picture(value: str | None, current: str | None = None) -> str | None:
    """For profile, chat and technician pictures. Returns the link to save in MongoDB.

    `value` is a new picture ("data:image/…;base64,…"), the current link sent back unchanged,
    or empty to remove the picture. Links to other places are refused.
    """
    if not value:
        return None
    if current and value in (current, url(current)):
        return current
    error = HTTPException(422, "Please send a JPEG, PNG or WebP picture.")
    header, _, encoded = value.partition(",")
    if not (header.startswith("data:image/") and header.endswith(";base64")):
        raise error
    try:
        content = base64.b64decode(encoded, validate=True)
    except binascii.Error as problem:
        raise error from problem
    content_type = file_type(content[:16])
    if content_type not in PICTURE_TYPES:  # e.g. SVG, which can carry scripts
        raise error
    link, path = _new_file(content_type)
    await run_in_threadpool(path.write_bytes, content)
    return link


async def save_bytes(content: bytes, content_type: str) -> str:
    """Save a file we made ourselves (e.g. a converted picture). Returns the link."""
    link, path = _new_file(content_type)
    await run_in_threadpool(path.write_bytes, content)
    return link


def delete(*links: str | None) -> None:
    for link in links:
        path = path_of(link.rsplit("/", 1)[-1]) if link else None
        if path:
            path.unlink(missing_ok=True)


def of_order(order: dict) -> list[str]:
    """Every file that belongs to one order."""
    return [a["url"] for a in order["attachments"]] + [
        m["photo"] for m in order["messages"] if m["photo"]
    ]
