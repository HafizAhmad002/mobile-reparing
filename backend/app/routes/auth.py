"""Admin login. Customers have no accounts: they use their order reference and phone number."""

from fastapi import APIRouter, HTTPException, Request

from app import database, schemas
from app.security import (
    AdminUser,
    client_ip,
    create_token,
    hash_password,
    limit,
    limiter,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["admin login"])


def admin_view(user: dict) -> dict:
    return {"id": str(user["_id"]), "email": user["email"], "name": user["name"]}


def _logged_in(user: dict) -> dict:
    return {"token": create_token(user), "user": admin_view(user)}


@router.post("/login", dependencies=[limit("login-all", 30, 900)])
async def log_in(data: schemas.Login, request: Request):
    key = f"login:{client_ip(request)}:{data.email}"
    limiter.check(key, 5, 900)
    user = await database.db.users.find_one({"email": data.email, "role": "admin"})
    if not verify_password(data.password, user["passwordHash"] if user else None):
        limiter.add(key)
        raise HTTPException(401, "Email or password is not correct.")
    limiter.clear(key)
    return _logged_in(user)


@router.get("/me")
async def me(user: AdminUser):
    return admin_view(user)


async def _end_sessions(user: dict, **changes) -> dict:
    update = {"$inc": {"tokenVersion": 1}}
    if changes:
        update["$set"] = changes
    await database.db.users.update_one({"_id": user["_id"]}, update)
    return await database.db.users.find_one({"_id": user["_id"]})


@router.post("/logout-all")
async def log_out_everywhere(user: AdminUser):
    """To log out on one device the website just deletes its token."""
    await _end_sessions(user)
    return {"ok": True}


@router.post("/change-password")
async def change_password(data: schemas.ChangePassword, user: AdminUser):
    """Logs out every other device and returns a new token for this one."""
    key = f"password:{user['_id']}"
    limiter.check(key, 5, 900)
    if not verify_password(data.current_password, user["passwordHash"]):
        limiter.add(key)
        raise HTTPException(422, "Your current password is not correct.")
    updated = await _end_sessions(user, passwordHash=hash_password(data.new_password))
    return _logged_in(updated)
