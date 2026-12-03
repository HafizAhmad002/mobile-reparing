"""Create an admin login, or reset its password.

    python create_admin.py you@example.com "Your Name"
"""

import asyncio
import getpass
import os
import sys

from app import database
from app.admins import MIN_PASSWORD, create_admin


async def main(email: str, name: str, password: str) -> None:
    await database.connect()
    try:
        await create_admin(email, name, password)
    finally:
        await database.close()


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    # Typed secretly (or from ADMIN_PASSWORD), so it never lands in your command history.
    secret = os.environ.get("ADMIN_PASSWORD") or getpass.getpass("Password (10+ characters): ")
    if len(secret) < MIN_PASSWORD:
        sys.exit(f"Admin passwords need at least {MIN_PASSWORD} characters.")
    try:
        asyncio.run(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "Admin", secret))
    except database.DatabaseSetupError as problem:
        sys.exit(str(problem))
    print(f"Admin ready: {sys.argv[1].lower()}")
