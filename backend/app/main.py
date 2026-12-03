import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pymongo.errors import PyMongoError

from app import admins, database, files
from app.config import get_settings
from app.routes import admin, auth, orders, public

MB = 1024 * 1024
log = logging.getLogger("fixpoint")


@asynccontextmanager
async def lifespan(_: FastAPI):
    await database.connect()
    await admins.create_first_admin()
    yield
    await database.close()


config = get_settings()
app = FastAPI(
    title="FixPoint API",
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
    log.error("Database error: %s", error)
    return JSONResponse(
        {"detail": "We are busy for a moment. Please try again."}, status_code=503
    )


@app.middleware("http")
async def protect(request: Request, call_next):
    if request.method in ("POST", "PUT", "PATCH"):
        # Browsers always say how big a request is. Refuse ones that don't, or are too big.
        if "transfer-encoding" in request.headers:
            return JSONResponse({"detail": "Content-Length is required."}, status_code=411)
        path = request.url.path
        is_upload = path.startswith(("/api/orders/", "/api/contact/")) and path.endswith(
            "/attachments"
        )
        limit = 51 * MB if is_upload else 2 * MB
        if int(request.headers.get("content-length") or 0) > limit:
            return JSONResponse({"detail": "That is too big to send."}, status_code=413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"  # responses hold personal data
    return response


# Added last so it runs first: error responses get CORS headers too.
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "X-Order-Phone", "X-Upload-Token"],
    expose_headers=["Content-Disposition"],
)

api = APIRouter(prefix="/api")
for module in (public, auth, orders, admin):
    api.include_router(module.router)
app.include_router(api)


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
    await database.db.command("ping")
    return {"status": "ok"}
