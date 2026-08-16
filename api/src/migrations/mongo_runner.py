from __future__ import annotations

import importlib
import logging
import pkgutil
from datetime import datetime, UTC
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)

_MONGO_MIGRATIONS_DIR = Path(__file__).resolve().parent / "mongo"

_MIGRATIONS_COLLECTION = "_migrations"



def _discover_migrations() -> list[str]:
    """
    Return sorted module names (without package prefix) of every migration
    found in src/migrations/mongo/, e.g. ["0001_initial_indexes", ...].
    """
    names: list[str] = []
    for finder, module_name, is_pkg in pkgutil.iter_modules([str(_MONGO_MIGRATIONS_DIR)]):
        if not module_name.startswith("_"):  # skip __init__ and private files
            names.append(module_name)
    return sorted(names)


def _load_migration(name: str):
    """Import and return the migration module for *name*."""
    package = "src.migrations.mongo"
    return importlib.import_module(f"{package}.{name}")


async def _get_applied_names(db) -> set[str]:
    """Return the set of migration names that are marked 'applied' in the DB."""
    cursor = db[_MIGRATIONS_COLLECTION].find(
        {"status": "applied"},
        {"name": 1, "_id": 0},
    )
    return {doc["name"] async for doc in cursor}


async def _record_migration(
    db,
    name: str,
    description: str,
    status: str,
    error: Optional[str] = None,
) -> None:
    await db[_MIGRATIONS_COLLECTION].update_one(
        {"name": name},
        {
            "$set": {
                "name": name,
                "description": description,
                "applied_at": datetime.now(UTC),
                "status": status,
                "error": error,
            }
        },
        upsert=True,
    )


async def run_mongo_migrations(db=None) -> None:
    
    if db is None:
        from src.core.mongo import mongo_db as db

    logger.info("MongoDB — checking migration state …")

    try:
        await db[_MIGRATIONS_COLLECTION].create_index("name", unique=True)
    except Exception as exc:  
        logger.debug("MongoDB — could not create index on _migrations.name: %s", exc)

    all_migrations = _discover_migrations()
    if not all_migrations:
        logger.info("MongoDB — no migration files found, nothing to do.")
        return

    applied = await _get_applied_names(db)
    pending = [m for m in all_migrations if m not in applied]

    if not pending:
        logger.info("MongoDB — all %d migration(s) already applied.", len(all_migrations))
        return

    logger.info(
        "MongoDB — %d migration(s) pending out of %d total.",
        len(pending),
        len(all_migrations),
    )

    for name in pending:
        module = _load_migration(name)
        description = getattr(module, "description", name)

        logger.info("MongoDB — applying migration: %s", name)
        try:
            await module.up(db)
            await _record_migration(db, name, description, status="applied")
            logger.info("MongoDB — migration applied:  %s", name)
        except Exception as exc:
            error_msg = f"{type(exc).__name__}: {exc}"
            logger.exception("MongoDB — migration FAILED: %s — %s", name, error_msg)
            await _record_migration(db, name, description, status="failed", error=error_msg)
            raise

    logger.info("MongoDB — migrations complete.")


async def run_single_mongo_down(name: str, db=None) -> None:
  
    if db is None:
        from src.core.mongo import mongo_db as db  # type: ignore[assignment]

    applied = await _get_applied_names(db)
    if name not in applied:
        logger.warning(
            "MongoDB — migration '%s' is not currently applied; skipping rollback.", name
        )
        return

    module = _load_migration(name)
    description = getattr(module, "description", name)

    logger.info("MongoDB — rolling back migration: %s", name)
    try:
        await module.down(db)
        # Remove the tracking document so the migration can be re-applied later.
        await db[_MIGRATIONS_COLLECTION].delete_one({"name": name})
        logger.info("MongoDB — rollback complete: %s", name)
    except Exception as exc:
        logger.exception("MongoDB — rollback FAILED: %s — %s", name, exc)
        raise


async def get_mongo_migration_status(db=None) -> list[dict]:
    """
    Return status information for all known migrations.

    Each dict contains:
        name, description, status ("applied" | "failed" | "pending"), applied_at, error
    """
    if db is None:
        from src.core.mongo import mongo_db as db  # type: ignore[assignment]

    all_migrations = _discover_migrations()
    tracking: dict[str, dict] = {}

    cursor = db[_MIGRATIONS_COLLECTION].find({}, {"_id": 0})
    async for doc in cursor:
        tracking[doc["name"]] = doc

    result: list[dict] = []
    for name in all_migrations:
        module = _load_migration(name)
        tracked = tracking.get(name, {})
        result.append(
            {
                "name": name,
                "description": getattr(module, "description", name),
                "status": tracked.get("status", "pending"),
                "applied_at": tracked.get("applied_at"),
                "error": tracked.get("error"),
            }
        )
    return result