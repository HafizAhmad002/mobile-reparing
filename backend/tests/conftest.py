import os
import shutil
import tempfile
from datetime import timedelta
from pathlib import Path

import pytest

# SAFETY: tests DELETE their database. They only ever use the one named "fixpoint_test",
# and never your MONGODB_URL. Set TEST_MONGODB_URL (e.g. your Atlas address) to run them.
TEST_URL = os.environ.get("TEST_MONGODB_URL", "mongodb://127.0.0.1:27017/?directConnection=true")
TEST_DB = "fixpoint_test"
# Tests empty this folder, so it is always a new temporary one, never your UPLOAD_DIR.
UPLOADS = Path(tempfile.mkdtemp(prefix="fixpoint-test-uploads-"))
os.environ.update(
    MONGODB_URL=TEST_URL,
    DB_NAME=TEST_DB,
    SECRET_KEY="test-secret-key-that-is-long-enough-123456",
    POSTCODE_LOOKUP="false",
    UPLOAD_DIR=str(UPLOADS),
    # Never use the admin from your .env in tests
    ADMIN_EMAIL="",
    ADMIN_PASSWORD="",
    # Tests never send real email
    SMTP_HOST="",
    BACKEND_URL="http://testserver",
)

from fastapi.testclient import TestClient
from pymongo import MongoClient
from pymongo.errors import PyMongoError

from app.admins import create_admin
from app.main import app
from app.rules import london_now
from app.security import limiter

ADMIN = {"email": "owner@example.com", "password": "owner-password-123"}
DIDSBURY = {"lat": 53.4167, "lon": -2.2306}
PHONE = "07700 900123"


@pytest.fixture(scope="session")
def mongo():
    connection = MongoClient(TEST_URL, serverSelectionTimeoutMS=4000)
    try:
        connection.admin.command("ping")
    except PyMongoError:
        pytest.skip("No test database. Set TEST_MONGODB_URL (see README).")
    yield connection
    connection.close()


@pytest.fixture
def client(mongo):
    mongo.drop_database(TEST_DB)
    limiter.reset()
    shutil.rmtree(UPLOADS, ignore_errors=True)
    with TestClient(app) as test_client:
        yield test_client


def tomorrow(days: int = 1) -> str:
    return (london_now().date() + timedelta(days=days)).isoformat()


def booking(start: str = "10:00", day: str | None = None, **changes) -> dict:
    return {
        "customer": {
            "name": "Sam Taylor",
            "phone": PHONE,
            "email": "sam@example.com",
            "address": "12 Wilmslow Road",
            "postcode": "M20 6AG",
        },
        "device": {"kind": "phone", "brand": "Apple", "model": "iPhone 13"},
        "issues": ["screen"],
        "location": DIDSBURY,
        "slot": {"date": day or tomorrow(), "start": start},
        **changes,
    }


def bearer(login: dict) -> dict:
    return {"Authorization": f"Bearer {login['token']}"}


@pytest.fixture
def admin(client) -> dict:
    """Headers for a logged-in admin."""
    client.portal.call(create_admin, ADMIN["email"], "Owner", ADMIN["password"])
    response = client.post("/api/auth/login", json=ADMIN)
    assert response.status_code == 200, response.text
    return bearer(response.json())


def stored_files() -> int:
    return len(list(UPLOADS.glob('*'))) if UPLOADS.exists() else 0


def book(client, **kwargs) -> dict:
    response = client.post("/api/orders/repairs", json=booking(**kwargs))
    assert response.status_code == 201, response.text
    return response.json()
