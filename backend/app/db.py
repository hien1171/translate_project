from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from .config import get_settings

client: AsyncIOMotorClient | None = None


def init_mongo_client() -> AsyncIOMotorClient:
    global client
    if client is None:
        settings = get_settings()
        client = AsyncIOMotorClient(settings.mongodb_uri)
    return client


def get_database() -> AsyncIOMotorDatabase:
    settings = get_settings()
    mongo_client = init_mongo_client()
    return mongo_client[settings.mongodb_db]
