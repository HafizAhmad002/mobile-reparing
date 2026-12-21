import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import APIRouter, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pymongo.errors import PyMongoError

from app import admins, database, files
from app.config import get_settings
from app.routes import admin, auth, blog, orders, pages, public

MB = 1024 * 1024
RETRY_SECONDS = 10  # how often to try the database again while it can't be reached
log = logging.getLogger("uvicorn.error")  # shows in the server window


async def start_database() -> bool:
    """Connect and create the first admin. False (and the reason is kept) if it can't be done."""
    try:
        await database.connect()
        await admins.create_first_admin()
    except (database.DatabaseSetupError, PyMongoError) as error:
        await database.close()
        if isinstance(error, database.DatabaseSetupError):
            reason = str(error).strip()
        else:  # a driver message may contain the address, so it is not kept
            reason = f"DATABASE NOT CONNECTED\n{type(error).__name__}"
        if reason != database.problem:  # say it once, not every few seconds
            database.problem = reason
            log.error("%s\nTrying again every %s seconds.", reason, RETRY_SECONDS)
        return False
    log.info("Database connected.")
    return True


async def keep_trying() -> None:
    while not database.ready:
        await asyncio.sleep(RETRY_SECONDS)
        await start_database()


@asynccontextmanager
async def lifespan(_: FastAPI):
    # The server starts even without the database, so the website gets a clear answer
    # instead of "connection refused", and it connects by itself once the database allows it.
    retry = None if await start_database() else asyncio.create_task(keep_trying())
    yield
    if retry:
        retry.cancel()
        with suppress(asyncio.CancelledError):
            await retry
    await database.close()


config = get_settings()
app = FastAPI(
    title="FixZeno API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if config.show_docs else None,
    redoc_url=None,
    openapi_url="/openapi.json" if config.show_docs else None,
)


@app.exception_handler(RequestValidationError)
async def invalid_input(_: Request, error: RequestValidationError):
    # Field names and messages only: what was typed (e.g. passwords) is never sent back.
    fields = {}
    for item in error.errors():
        path = ".".join(str(p) for p in item["loc"] if p not in ("body", "query", "header"))
        fields[path or "request"] = item["msg"].removeprefix("Value error, ")
    message = next(iter(fields.values()), "Please check what you entered.")
    return JSONResponse({"detail": message, "fields": fields}, status_code=422)


@app.exception_handler(PyMongoError)
async def database_problem(_: Request, error: PyMongoError):
    # Not the message itself: it can repeat a customer's email or phone number
    log.error("Database error: %s (code %s)", type(error).__name__, getattr(error, "code", None))
    return JSONResponse(
        {"detail": "We are busy for a moment. Please try again."}, status_code=503
    )


NOT_CONNECTED = "We can’t reach our database just now. Please try again in a few minutes."
NOT_CONNECTED_ADMIN = (
    "The server is running but the database is not connected. In MongoDB Atlas -> Network "
    "Access, add your current IP address. The server window shows the details."
)


@app.middleware("http")
async def protect(request: Request, call_next):
    path = request.url.path
    if not database.ready and path.startswith("/api/"):
        staff = path.startswith(("/api/auth/", "/api/admin/"))
        return JSONResponse(
            {"detail": NOT_CONNECTED_ADMIN if staff else NOT_CONNECTED}, status_code=503
        )
    if request.method in ("POST", "PUT", "PATCH"):
        # Browsers always say how big a request is. Refuse ones that don't, or are too big.
        if "transfer-encoding" in request.headers:
            return JSONResponse({"detail": "Content-Length is required."}, status_code=411)
        is_upload = path.startswith(("/api/orders/", "/api/contact/")) and path.endswith(
            "/attachments"
        )
        is_blog_image = path == "/api/admin/blog/image"  # the owner's photo, shrunk on the server
        limit = 51 * MB if is_upload else 11 * MB if is_blog_image else 2 * MB
        if int(request.headers.get("content-length") or 0) > limit:
            return JSONResponse({"detail": "That is too big to send."}, status_code=413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"  # responses hold personal data
    return response


# The price list is large as text and small compressed. Photos and videos are left as they are.
app.add_middleware(GZipMiddleware, minimum_size=1000, compresslevel=6)

# Added last so it runs first: error responses get CORS headers too.
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    # X-Order-Phone is no longer used; it stays allowed so pages opened before the update still work
    allow_headers=["Authorization", "Content-Type", "X-Order-Phone", "X-Upload-Token"],
    expose_headers=["Content-Disposition"],
)

api = APIRouter(prefix="/api")
for module in (public, auth, orders, admin, blog):
    api.include_router(module.router)
api.include_router(blog.admin_router)
app.include_router(api)
app.include_router(pages.router)


@app.get("/files/{name}")
async def get_file(name: str):
    """Photos and videos, by the link saved on the order or profile."""
    path = files.path_of(name)
    if not path or not path.is_file():
        raise HTTPException(404, "File not found.")
    return FileResponse(
        path,
        media_type=files.CONTENT_TYPES[path.suffix],
        headers={"Cache-Control": "private, max-age=3600"},
    )


@app.get("/health")
async def health():
    if not database.ready:
        return JSONResponse(
            {"status": "database not connected", "problem": database.problem}, status_code=503
        )
    await database.db.command("ping")
    return {"status": "ok"}
