"""MongoDB connection and a few small helpers."""

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import HTTPException
from pymongo import DESCENDING, AsyncMongoClient
from pymongo.errors import (
    ConfigurationError,
    ConnectionFailure,
    DuplicateKeyError,
    OperationFailure,
)

from app import data
from app.config import get_settings

client: AsyncMongoClient | None = None
db = None  # the database, set by connect()
ready = False  # True once the database answers
problem = ""  # why it does not (never includes the address)


class DatabaseSetupError(RuntimeError):
    """MongoDB can't be used. The message says what to fix, and never includes the address."""


PLACEHOLDERS = ("YOUR-CLUSTER", "USERNAME:PASSWORD", "<db_password>")


def _setup_error(problem: str) -> DatabaseSetupError:
    return DatabaseSetupError(f"\n\nDATABASE NOT CONNECTED\n{problem}\n")


async def connect() -> None:
    global client, db, ready, problem
    config = get_settings()
    if any(text in config.mongodb_url for text in PLACEHOLDERS):
        raise _setup_error(
            "MONGODB_URL in backend/.env is still the example address.\n"
            "Paste your own address there: MongoDB Atlas -> Connect -> Drivers.\n"
            "Replace <db_password> with your database user's password, then start again."
        )
    try:
        client = AsyncMongoClient(
            config.mongodb_url, tz_aware=True, serverSelectionTimeoutMS=10_000
        )
        db = client[config.db_name]
        await client.admin.command("ping")  # fail at start-up if something is wrong
    except ConfigurationError as error:  # includes a wrong cluster name
        raise _setup_error(
            "The MONGODB_URL address in backend/.env is not right.\n"
            "Copy it again from MongoDB Atlas -> Connect -> Drivers. A password with\n"
            "characters like @ : / ? # must be URL-encoded (@ becomes %40)."
        ) from error
    except OperationFailure as error:
        raise _setup_error(
            "MongoDB refused the user name or password in MONGODB_URL.\n"
            "Check them in MongoDB Atlas -> Database Access."
        ) from error
    except ConnectionFailure as error:
        raise _setup_error(
            "MongoDB could not be reached. Check your internet, and add your IP address in\n"
            "MongoDB Atlas -> Network Access (\"Add Current IP Address\"). Your IP can change\n"
            "when your router restarts. Also check there that the cluster is not paused."
        ) from error
    await _create_indexes()
    await _seed()
    ready, problem = True, ""


async def close() -> None:
    global client, ready
    ready = False
    if client:
        await client.close()
        client = None


async def transaction(work):
    """Run `work(session)` so that all its changes happen together, or none of them.

    MongoDB may run `work` again if two requests collide, so it must read its data inside.
    """
    async with client.start_session() as session:
        return await session.with_transaction(work)


async def ensure(collection: str, key: str) -> None:
    """Create an empty document if it is missing. Call this BEFORE a transaction uses it."""
    try:
        await db[collection].update_one({"_id": key}, {"$setOnInsert": {"n": 0}}, upsert=True)
    except DuplicateKeyError:
        pass  # another request created it at the same moment


def object_id(value: str) -> ObjectId:
    try:
        return ObjectId(value)
    except (InvalidId, TypeError) as error:
        raise HTTPException(404, "Not found.") from error


def out(document: dict) -> dict:
    """`_id` -> `id`, ready to send as JSON."""
    result = {**document}
    result["id"] = str(result.pop("_id"))
    return result


async def _create_indexes() -> None:
    await db.users.create_index("email", unique=True)
    for field in ("status", "slot.date", "customer.phone", "warrantyOf", "userId"):
        await db.orders.create_index(field)
    await db.orders.create_index([("createdAt", DESCENDING)])
    await db.orders.create_index(
        "receipt.number",
        unique=True,
        partialFilterExpression={"receipt.number": {"$type": "string"}},
    )
    await db.blog_posts.create_index("slug", unique=True)
    await db.blog_posts.create_index("previousSlugs")
    await db.blog_posts.create_index([("status", 1), ("publishedAt", DESCENDING)])
    await db.notifications.create_index([("createdAt", DESCENDING)])
    await db.notifications.create_index("orderRef")
    await db.notifications.create_index(
        "dedupeKey", unique=True, partialFilterExpression={"dedupeKey": {"$type": "string"}}
    )


async def _seed() -> None:
    """Starting accessory list and message templates. Safe to run every time."""
    for item_id, category, name in data.ACCESSORIES:
        await db.accessories.update_one(
            {"_id": item_id},
            {
                "$setOnInsert": {
                    "name": name,
                    "category": category,
                    "price": None,
                    "stock": None,
                    "low": 2,
                }
            },
            upsert=True,
        )
    await db.config.update_one(
        {"_id": "templates"}, {"$setOnInsert": {"list": data.TEMPLATES}}, upsert=True
    )
