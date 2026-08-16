import logging
from pathlib import Path

from sqlmodel import create_engine

from src.core.settings import settings
# Importar sempre todos os modelos aqui para que o SQLModel possa registrá-los corretamente
from src.models import user, Services, Category
from src.models import gdpr
from src.models import sla

logger = logging.getLogger(__name__)

engine = create_engine(str(settings.PGSQL_DATABASE_URI))


_API_DIR = Path(__file__).resolve().parent.parent.parent


def _get_alembic_config():
    """Return an Alembic Config object with the correct script location."""
    from alembic.config import Config

    cfg = Config(str(_API_DIR / "alembic.ini"))

    cfg.set_main_option("script_location", str(_API_DIR / "alembic"))
    return cfg


async def init_db() -> None:
    """
    Apply pending PostgreSQL migrations via Alembic.

    Alembic's command.upgrade / command.stamp are synchronous.  Calling them
    inside an async function is intentional: during startup the event loop is
    not serving requests yet, so blocking is acceptable.
    """
    from alembic import command
    from sqlalchemy import inspect, text

    logger.info("PostgreSQL — checking migration state …")

    try:
        with engine.connect() as conn:
            existing_tables: set[str] = set(inspect(conn).get_table_names())
            has_alembic_version = "alembic_version" in existing_tables
            has_app_tables = "organization" in existing_tables

        cfg = _get_alembic_config()

        if has_alembic_version or not has_app_tables:
            logger.info("PostgreSQL — running: alembic upgrade head")
            command.upgrade(cfg, "head")
        else:
           
            logger.warning(
                "PostgreSQL — detected pre-migration database "
                "(tables present, alembic_version table absent). "
                "Stamping at head revision — no DDL will be executed."
            )
            command.stamp(cfg, "head")

        logger.info("PostgreSQL — migrations up to date.")

    except Exception:
        logger.exception("PostgreSQL — migration failed. Application startup aborted.")
        raise