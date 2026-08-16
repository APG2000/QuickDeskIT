import sys
import logging
from pathlib import Path
from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool
from sqlmodel import SQLModel


_api_dir = Path(__file__).resolve().parent.parent 
if str(_api_dir) not in sys.path:
    sys.path.insert(0, str(_api_dir))

from sqlalchemy import String
from sqlmodel.sql.sqltypes import AutoString
from src.models.organization import Organization
from src.models.Services import Service
from src.models.Category import Category

from src.models.Ticket import (
    TicketBase,
    TicketResponse,
    TicketAssignment,
    TicketHistory,
    TicketRating,
)

from src.models.worker_specialization import (
    WorkerProfile,
    WorkerSpecialization,
)

from src.models.sla import SLARule
from src.models.PushNotification import PushNotification
from src.models.userNotificationsSettings import UserNotificationsSettings
from src.models.gdpr import GdprDeletionLog


config = context.config

logger = logging.getLogger("alembic.env")

target_metadata = SQLModel.metadata




def _get_database_url() -> str:
    """
    Build the PostgreSQL connection URL from environment variables directly.

    Intentionally avoids importing src.core.settings so that alembic commands
    can be run with only the five POSTGRES_* variables set — no RabbitMQ,
    Keycloak, MinIO or SMTP variables required.
    """
    import os

    server   = os.environ.get("POSTGRES_SERVER",   "localhost")
    port     = os.environ.get("POSTGRES_PORT",     "5432")
    user     = os.environ.get("POSTGRES_USER",     "")
    password = os.environ.get("POSTGRES_PASSWORD", "")
    db       = os.environ.get("POSTGRES_DB",       "")

    return f"postgresql+psycopg://{user}:{password}@{server}:{port}/{db}"

def render_item(type_, obj, autogen_context):
    if isinstance(obj, AutoString):
        autogen_context.imports.add("import sqlalchemy as sa")
        return "sa.String()"
    return False


def run_migrations_offline() -> None:
    """
    Run migrations without a live DB connection (--sql mode).

    Emits DDL as SQL to stdout so it can be reviewed, piped to a file, or
    applied manually.  Useful for auditing or environments where the migration
    runner cannot connect directly.
    """
    url = _get_database_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        compare_type=False,
        dialect_opts={"paramstyle": "named"},
        render_item=render_item,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """
    Run migrations with a live database connection.

    Uses NullPool to avoid connection-pool leaks when called from within an
    already-running async application (uvicorn workers).  The advisory lock
    that Alembic acquires inside begin_transaction() ensures that concurrent
    workers cannot apply the same migration twice.
    """
    configuration = config.get_section(config.config_ini_section, {})
    configuration["sqlalchemy.url"] = _get_database_url()

    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=False,
            render_item=render_item,
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()