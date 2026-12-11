"""One login for everybody. The account decides where it leads: admins to the admin panel,
customers to their own orders. Sign-up only ever makes customers; admins are made in code
(`.env` or `create_admin.py`)."""

import secrets
from datetime import timedelta
from urllib.parse import urlsplit

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from pymongo.errors import DuplicateKeyError

from app import bookings, database, mail, schemas
from app.config import get_settings
from app.rules import utcnow
from app.security import (
    CurrentUser,
    client_ip,
    create_token,
    hash_password,
    limit,
    limiter,
    token_hash,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["login"])
MIN_ADMIN_PASSWORD = 10
THIS_COMPUTER = {"localhost", "127.0.0.1", "::1"}
RESET_MINUTES = 30
PROXY_HEADERS = ("x-forwarded-for", "x-forwarded-host", "x-forwarded-proto", "x-real-ip",
                 "forwarded", "via")


def user_view(user: dict) -> dict:
    return {
        "id": str(user["_id"]),
        "email": user["email"],
        "name": user["name"],
        "phone": user.get("phone", ""),
        "role": user["role"],
    }


def _logged_in(user: dict) -> dict:
    return {"token": create_token(user), "user": user_view(user)}


@router.post("/signup", status_code=201, dependencies=[limit("signup", 10, 3600)])
async def sign_up(data: schemas.SignUp):
    """Makes a customer account and logs it in."""
    if await database.db.users.find_one({"email": data.email}):
        raise HTTPException(409, "There is already an account with this email. Please log in.")
    user = {
        "email": data.email,
        "name": data.name,
        "phone": data.phone,
        "role": "customer",  # always: nobody can make an admin from the website
        "passwordHash": hash_password(data.password),
        "tokenVersion": 0,
        "createdAt": utcnow(),
    }
    try:
        user["_id"] = (await database.db.users.insert_one(user)).inserted_id
    except DuplicateKeyError as error:
        raise HTTPException(
            409, "There is already an account with this email. Please log in."
        ) from error
    return _logged_in(user)


@router.post("/login", dependencies=[limit("login-all", 30, 900)])
async def log_in(data: schemas.Login, request: Request):
    key = f"login:{client_ip(request)}:{data.email}"
    limiter.check(key, 5, 900)
    user = await database.db.users.find_one({"email": data.email})
    if not verify_password(data.password, user["passwordHash"] if user else None):
        limiter.add(key)
        raise HTTPException(401, "Email or password is not correct.")
    limiter.clear(key)
    return _logged_in(user)


def _local_site() -> bool:
    """Both configured addresses are this computer: a live site always has a real domain here."""
    config = get_settings()
    return all(
        urlsplit(address).hostname in THIS_COMPUTER
        for address in (config.frontend_url, config.backend_url)
    )


def _on_this_computer(request: Request) -> bool:
    """The browser and the server are both on this computer, with nothing in between."""
    origin = request.headers.get("origin")
    return (
        client_ip(request) in THIS_COMPUTER
        and request.url.hostname in THIS_COMPUTER
        and (not origin or urlsplit(origin).hostname in THIS_COMPUTER)
        and not any(name in request.headers for name in PROXY_HEADERS)
    )


@router.post("/local-admin")
async def local_admin(request: Request):
    """Logs the admin in without a password, only with ADMIN_AUTO_LOGIN=true on this computer."""
    config = get_settings()
    if not (config.admin_auto_login and _local_site() and _on_this_computer(request)):
        raise HTTPException(404, "Not found")
    wanted = {"role": "admin"}
    if config.admin_email:
        wanted["email"] = config.admin_email.strip().lower()
    users = database.db.users
    user = await users.find_one(wanted) or await users.find_one({"role": "admin"})
    if not user:
        raise HTTPException(404, "Not found")
    return _logged_in(user)


@router.get("/me")
async def me(user: CurrentUser):
    return user_view(user)


@router.get("/my-orders")
async def my_orders(user: CurrentUser):
    """The orders made while logged in to this account, newest first."""
    found = database.db.orders.find({"userId": str(user["_id"])}).sort("createdAt", -1).limit(100)
    return {"items": [bookings.public_view(order) async for order in found]}


async def _end_sessions(user: dict, **changes) -> dict:
    update = {"$inc": {"tokenVersion": 1}}
    if changes:
        update["$set"] = changes
    await database.db.users.update_one({"_id": user["_id"]}, update)
    return await database.db.users.find_one({"_id": user["_id"]})


@router.post("/logout-all")
async def log_out_everywhere(user: CurrentUser):
    """To log out on one device the website just deletes its token."""
    await _end_sessions(user)
    return {"ok": True}


@router.post("/change-password")
async def change_password(data: schemas.ChangePassword, user: CurrentUser):
    """Logs out every other device and returns a new token for this one."""
    key = f"password:{user['_id']}"
    limiter.check(key, 5, 900)
    if not verify_password(data.current_password, user["passwordHash"]):
        limiter.add(key)
        raise HTTPException(422, "Your current password is not correct.")
    if user["role"] == "admin" and len(data.new_password) < MIN_ADMIN_PASSWORD:
        raise HTTPException(422, f"Admin passwords need at least {MIN_ADMIN_PASSWORD} characters.")
    updated = await _end_sessions(user, passwordHash=hash_password(data.new_password))
    return _logged_in(updated)


@router.post("/change-email")
async def change_email(data: schemas.ChangeEmail, user: CurrentUser):
    """A new login email. Needs the current password; other devices are logged out."""
    key = f"email:{user['_id']}"
    limiter.check(key, 5, 900)
    if not verify_password(data.current_password, user["passwordHash"]):
        limiter.add(key)
        raise HTTPException(422, "Your current password is not correct.")
    if data.new_email == user["email"]:
        raise HTTPException(422, "That is already your login email.")
    if await database.db.users.find_one({"email": data.new_email}):
        raise HTTPException(409, "Another account already uses this email.")
    try:
        updated = await _end_sessions(user, email=data.new_email)
    except DuplicateKeyError as error:
        raise HTTPException(409, "Another account already uses this email.") from error
    return _logged_in(updated)


def _reset_link(token: str) -> str:
    config = get_settings()
    if config.admin_url:
        return f"{config.admin_url.rstrip('/')}/?reset={token}"
    return f"{config.frontend_url.rstrip('/')}/admin?reset={token}"


@router.post("/forgot-password", dependencies=[limit("forgot", 5, 3600)])
async def forgot_password(data: schemas.ForgotPassword, tasks: BackgroundTasks):
    """Emails an admin a link to choose a new password. The answer is the same whether or not the
    email belongs to an admin, so nobody can use this to find out who the admin is."""
    if not mail.ready():
        raise HTTPException(503, "Email is not set up on the server yet, so no link can be sent.")
    limiter.hit(f"forgot:{data.email}", 3, 3600)
    user = await database.db.users.find_one({"email": data.email, "role": "admin"})
    if user:
        token = secrets.token_urlsafe(32)
        reset = {"hash": token_hash(token), "until": utcnow() + timedelta(minutes=RESET_MINUTES)}
        await database.db.users.update_one({"_id": user["_id"]}, {"$set": {"reset": reset}})
        # Sent after answering, so the time taken does not tell whether the email is an admin's
        tasks.add_task(mail.password_reset, user["email"], _reset_link(token))
    return {"ok": True}


@router.post("/reset-password", dependencies=[limit("reset", 10, 3600)])
async def reset_password(data: schemas.ResetPassword):
    """Sets the new password from the emailed link (once), logs out every device, logs in here."""
    user = await database.db.users.find_one(
        {"reset.hash": token_hash(data.token), "reset.until": {"$gt": utcnow()}}
    )
    if not user:
        raise HTTPException(400, "This link has expired or was already used. Ask for a new one.")
    if user["role"] == "admin" and len(data.new_password) < MIN_ADMIN_PASSWORD:
        raise HTTPException(422, f"Admin passwords need at least {MIN_ADMIN_PASSWORD} characters.")
    await database.db.users.update_one({"_id": user["_id"]}, {"$unset": {"reset": ""}})
    updated = await _end_sessions(user, passwordHash=hash_password(data.new_password))
    limiter.clear(f"forgot:{user['email']}")
    return _logged_in(updated)
