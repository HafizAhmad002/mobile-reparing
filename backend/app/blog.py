"""Blog helpers: web addresses (slugs), Markdown -> safe HTML, and the featured picture.

The owner writes Markdown. It is turned into HTML on the server and cleaned with `nh3`, so a
pasted <script>, an onclick, or a javascript: link can never reach a visitor. The cleaned HTML is
saved next to the Markdown, so visitors never wait for it to be made.
"""

import io
import re
import unicodedata

import markdown
import nh3
from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError

from app import files
from app.config import get_settings

MAX_SLUG = 80
SLUG_PATTERN = r"^[a-z0-9]+(-[a-z0-9]+)*$"
RELATED_PATTERN = r"^[a-z0-9]+(-[a-z0-9]+)*$"
# A picture is either one we saved (/files/…) or one of the pictures shipped with the website.
_BUNDLED_IMAGE = re.compile(r"/images/blog/[a-z0-9-]+\.(jpg|jpeg|png|webp)")

MAX_UPLOAD = 10 * files.MB
IMAGE_WIDTH = 1600
IMAGE_QUALITY = 80
MAX_PIXELS = 50_000_000  # stops a tiny file that unpacks into a huge picture

# Only what an article needs. No images, tables, styles or scripts.
ALLOWED_TAGS = {
    "p", "br", "hr", "h2", "h3", "h4", "ul", "ol", "li", "strong", "em", "a",
    "blockquote", "code", "pre",
}  # fmt: skip
ALLOWED_ATTRIBUTES = {"a": {"href", "title"}}
ALLOWED_SCHEMES = {"http", "https", "mailto", "tel"}


def slugify(text: str) -> str:
    """ "Is your phone wet? Don't panic!" -> "is-your-phone-wet-dont-panic"."""
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    ascii_text = ascii_text.lower().replace("'", "").replace("’", "")
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text).strip("-")
    return slug[:MAX_SLUG].strip("-")


def render_markdown(source: str) -> str:
    """Markdown -> clean HTML. A top-level heading becomes a second-level one: the page's own
    title is the only <h1>."""
    html = markdown.markdown(source or "", extensions=["sane_lists"], output_format="html")
    html = re.sub(r"<(/?)h1(?=[\s>])", r"<\1h2", html)
    return nh3.clean(
        html,
        tags=ALLOWED_TAGS,
        attributes=ALLOWED_ATTRIBUTES,
        url_schemes=ALLOWED_SCHEMES,
        link_rel="noopener noreferrer",
    )


def reading_minutes(source: str) -> int:
    words = len(re.findall(r"\w+", source or ""))
    return max(1, round(words / 200))


def image_link(value: str) -> str:
    """A picture link as it is saved: "" (none), "/files/…" or "/images/blog/…". Else 422."""
    value = (value or "").strip()
    if not value:
        return ""
    prefix = get_settings().backend_url.rstrip("/")
    if value.startswith(prefix + "/files/"):
        value = value[len(prefix) :]
    if value.startswith("/files/"):
        path = files.path_of(value.rsplit("/", 1)[-1])
        if path and path.is_file():
            return value
    elif _BUNDLED_IMAGE.fullmatch(value):
        return value
    raise HTTPException(422, "Please upload the picture again.")


def image_url(link: str) -> str:
    """The address the website uses. Uploads come from the API, bundled pictures from the site."""
    return files.url(link) if link.startswith("/files/") else link


def to_webp(content: bytes) -> bytes:
    """Any JPEG, PNG or WebP photo -> a WebP at most 1600 px wide. The original is not kept."""
    error = HTTPException(422, "Please choose a JPEG, PNG or WebP picture.")
    if files.file_type(content[:16]) not in files.PICTURE_TYPES:
        raise error
    try:
        with Image.open(io.BytesIO(content)) as opened:
            if opened.width * opened.height > MAX_PIXELS:
                raise HTTPException(422, "That picture is too large. Please choose a smaller one.")
            picture = ImageOps.exif_transpose(opened)  # phone photos are often stored sideways
            if picture.width > IMAGE_WIDTH:
                height = round(picture.height * IMAGE_WIDTH / picture.width)
                picture = picture.resize((IMAGE_WIDTH, height), Image.Resampling.LANCZOS)
            has_alpha = picture.mode in ("RGBA", "LA", "P") and "transparency" in picture.info
            picture = picture.convert("RGBA" if has_alpha or picture.mode == "RGBA" else "RGB")
            out = io.BytesIO()
            picture.save(out, "WEBP", quality=IMAGE_QUALITY, method=4)
            return out.getvalue()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as problem:
        raise error from problem
