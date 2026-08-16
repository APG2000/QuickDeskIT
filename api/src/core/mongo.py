from motor.motor_asyncio import AsyncIOMotorClient
from src.core.settings import settings

mongo_client = AsyncIOMotorClient(settings.MONGO_URL, tz_aware=True)
mongo_db = mongo_client[settings.MONGO_INITDB_DATABASE]