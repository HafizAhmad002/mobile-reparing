"""Passwords, login tokens, who-is-asking checks and limits on repeated tries."""

import hashlib
import secrets
import time
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash

from app import database
from app.config import get_settings

_hasher = PasswordHash.recommended()  # Argon2
# Checked when the email does not exist, so both cases take the same time.
_DUMMY_HASH = _hasher.hash("not-a-real-password")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    ok = _hasher.verify(password, password_hash or _DUMMY_HASH)
    return ok and password_hash is not None


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def new_order_ref() -> str:
    return "FP-" + "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))


# ---------------------------------------------------------------- login tokens


def create_token(user: dict) -> str:
    config = get_settings()
    payload = {
        "sub": str(user["_id"]),
        # Raising tokenVersion in the database logs the admin out everywhere.
        "ver": user["tokenVersion"],
        "exp": datetime.now(UTC) + timedelta(hours=config.admin_login_hours),
    }
    return jwt.encode(payload, config.secret_key, algorithm="HS256")


_bearer = HTTPBearer(auto_error=False)
Credentials = Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]


async def admin_user(credentials: Credentials) -> dict:
    if not credentials:
        raise HTTPException(401, "Please log in.")
    expired = HTTPException(401, "Please log in again.")
    try:
        payload = jwt.decode(
            credentials.credentials,
            get_settings().secret_key,
            algorithms=["HS256"],
            options={"require": ["sub", "ver", "exp"]},
        )
    except jwt.PyJWTError as error:
        raise expired from error
    user = await database.db.users.find_one({"_id": database.object_id(payload["sub"])})
    if not user or user["tokenVersion"] != payload["ver"] or user["role"] != "admin":
        raise expired
    return user


AdminUser = Annotated[dict, Depends(admin_user)]


# ---------------------------------------------------------------- limits on repeated tries


class RateLimiter:
    """Kept in memory, which is right for ONE running server."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, limit: int, seconds: int) -> None:
        """Raise if `key` has used its allowance. Does not count as a try."""
        hits = self._hits[key]
        while hits and hits[0] <= time.monotonic() - seconds:
            hits.popleft()
        if len(hits) >= limit:
            raise HTTPException(429, "Too many tries. Please wait a while and try again.")

    def add(self, key: str) -> None:
        if len(self._hits) > 20_000:  # stop memory growing for ever
            self._hits.clear()
        self._hits[key].append(time.monotonic())

    def hit(self, key: str, limit: int, seconds: int) -> None:
        self.check(key, limit, seconds)
        self.add(key)

    def clear(self, key: str) -> None:
        self._hits.pop(key, None)

    def reset(self) -> None:
        self._hits.clear()


limiter = RateLimiter()


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def limit(name: str, times: int, seconds: int):
    """Route dependency: `times` requests per `seconds` for each visitor."""

    def check(request: Request) -> None:
        limiter.hit(f"{name}:{client_ip(request)}", times, seconds)

    return Depends(check)
