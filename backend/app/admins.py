"""Admin accounts. There is no web page that can create one."""

import logging

from app import database
from app.config import get_settings
from app.rules import utcnow
from app.security import hash_password

MIN_PASSWORD = 10
log = logging.getLogger("uvicorn.error")  # shows in the server window


async def create_admin(email: str, name: str, password: str) -> None:
    """Create an admin, or reset their password if the email already exists."""
    email = email.strip().lower()
    existing = await database.db.users.find_one({"email": email})
    if existing:
        await database.db.users.update_one(
            {"_id": existing["_id"]},
            {
                "$set": {"role": "admin", "passwordHash": hash_password(password)},
                "$inc": {"tokenVersion": 1},
            },
        )
    else:
        await database.db.users.insert_one(
            {
                "email": email,
                "name": name,
                "role": "admin",
                "passwordHash": hash_password(password),
                "adminPrefs": {},
                "tokenVersion": 0,
                "createdAt": utcnow(),
            }
        )


async def create_first_admin() -> None:
    """Make the admin named by ADMIN_EMAIL and ADMIN_PASSWORD in `.env`, if it doesn't exist.

    Once any admin exists nothing is done, so restarting never changes a password, and an admin
    who changed their login email in Admin -> Settings does not get the old account back.
    """
    config = get_settings()
    email = config.admin_email.strip().lower()
    if not email or not config.admin_password:
        return
    if await database.db.users.find_one({"role": "admin"}):
        return
    if len(config.admin_password) < MIN_PASSWORD:
        log.warning("Admin not created: ADMIN_PASSWORD needs %s+ characters.", MIN_PASSWORD)
        return
    await create_admin(email, "Admin", config.admin_password)
    log.info("Admin account created. You can now log in at /admin.")
