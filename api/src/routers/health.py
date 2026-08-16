from fastapi import APIRouter, Depends
from pymongo.errors import PyMongoError
from src.core.mongo import mongo_db

router = APIRouter(prefix="/health", tags=["Health"])

@router.get("/mongo")
async def health_mongo():
    """
    Testa se o MongoDB está disponível.
    """
    try:
        await mongo_db.command("ping")
        return {"mongo": "connected"}
    except PyMongoError as e:
        return {"mongo": "error", "detail": str(e)}
    except Exception as e:
        return {"mongo": "error", "detail": f"Unexpected error: {e}"}

@router.get("/")
async def health_root():
    return {"status": "ok"}