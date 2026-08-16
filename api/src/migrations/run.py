"""
Usage (always run from the api/ directory):

  # Apply all pending migrations (PostgreSQL + MongoDB)
  uv run python -m src.migrations.run upgrade

  # Apply only PostgreSQL migrations
  uv run python -m src.migrations.run upgrade --db postgres

  # Apply only MongoDB migrations
  uv run python -m src.migrations.run upgrade --db mongo

  # Show current revision and pending migrations
  uv run python -m src.migrations.run status

  # Revert the last PostgreSQL migration
  uv run python -m src.migrations.run postgres-downgrade -1

  # Revert to a specific PostgreSQL revision (by revision ID)
  uv run python -m src.migrations.run postgres-downgrade d3a8b2c4e5f6

  # Revert a specific MongoDB migration
  uv run python -m src.migrations.run mongo-downgrade 0001_initial_indexes

  # Stamp an existing PostgreSQL database at head (no DDL)
  uv run python -m src.migrations.run postgres-stamp head

  # For finer-grained Alembic control, use the alembic CLI directly:
  uv run alembic --help
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

# Ensure api/ is on sys.path regardless of CWD.
_api_dir = Path(__file__).resolve().parent.parent.parent
if str(_api_dir) not in sys.path:
    sys.path.insert(0, str(_api_dir))


# ---------------------------------------------------------------------------
# PostgreSQL helpers (synchronous — Alembic is sync)
# ---------------------------------------------------------------------------

def _get_alembic_config():
    from alembic.config import Config
    cfg = Config(str(_api_dir / "alembic.ini"))
    cfg.set_main_option("script_location", str(_api_dir / "alembic"))
    return cfg


def postgres_upgrade(revision: str = "head") -> None:
    from alembic import command
    print(f"[postgres] upgrade → {revision}")
    command.upgrade(_get_alembic_config(), revision)
    print("[postgres] done.")


def postgres_downgrade(revision: str) -> None:
    from alembic import command
    print(f"[postgres] downgrade → {revision}")
    command.downgrade(_get_alembic_config(), revision)
    print("[postgres] done.")


def postgres_stamp(revision: str) -> None:
    from alembic import command
    print(f"[postgres] stamp → {revision}")
    command.stamp(_get_alembic_config(), revision)
    print("[postgres] done.")


def postgres_current() -> None:
    from alembic import command
    command.current(_get_alembic_config(), verbose=True)


def postgres_history() -> None:
    from alembic import command
    command.history(_get_alembic_config(), verbose=True)


# ---------------------------------------------------------------------------
# MongoDB helpers (async)
# ---------------------------------------------------------------------------

async def _mongo_upgrade() -> None:
    from src.migrations.mongo_runner import run_mongo_migrations
    await run_mongo_migrations()


async def _mongo_downgrade(name: str) -> None:
    from src.migrations.mongo_runner import run_single_mongo_down
    await run_single_mongo_down(name)


async def _mongo_status() -> None:
    from src.migrations.mongo_runner import get_mongo_migration_status
    rows = await get_mongo_migration_status()
    if not rows:
        print("[mongo] No migrations found.")
        return
    print(f"\n{'NAME':<40} {'STATUS':<10} {'APPLIED AT'}")
    print("-" * 75)
    for row in rows:
        applied_at = row["applied_at"].isoformat() if row["applied_at"] else "—"
        status = row["status"]
        print(f"{row['name']:<40} {status:<10} {applied_at}")
    print()


# ---------------------------------------------------------------------------
# Combined upgrade
# ---------------------------------------------------------------------------

async def _upgrade_all(revision: str) -> None:
    """Run PostgreSQL then MongoDB migrations."""
    postgres_upgrade(revision)

    print("[mongo] running migrations …")
    from src.migrations.mongo_runner import run_mongo_migrations
    await run_mongo_migrations()


async def _status_all() -> None:
    print("\n=== PostgreSQL ===")
    postgres_current()

    print("\n=== MongoDB ===")
    await _mongo_status()


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m src.migrations.run",
        description="QuickDesk database migration CLI.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    sub = parser.add_subparsers(dest="command", required=True)

    # -- upgrade -------------------------------------------------------
    up = sub.add_parser("upgrade", help="Apply pending migrations.")
    up.add_argument(
        "--db",
        choices=["all", "postgres", "mongo"],
        default="all",
        help="Which database to migrate (default: all).",
    )
    up.add_argument(
        "revision",
        nargs="?",
        default="head",
        help="Target Alembic revision (postgres only, default: head).",
    )

    # -- status --------------------------------------------------------
    sub.add_parser("status", help="Show current migration state for both databases.")

    # -- postgres-downgrade --------------------------------------------
    pd = sub.add_parser("postgres-downgrade", help="Revert PostgreSQL migrations.")
    pd.add_argument(
        "revision",
        help="Target revision (e.g. '-1' for one step back, or a revision ID).",
    )

    # -- postgres-stamp ------------------------------------------------
    ps = sub.add_parser(
        "postgres-stamp",
        help="Stamp PostgreSQL at a revision without running DDL.",
    )
    ps.add_argument(
        "revision",
        help="Revision to stamp (use 'head' for the latest).",
    )

    # -- postgres-history ----------------------------------------------
    sub.add_parser("postgres-history", help="Show Alembic revision history.")

    # -- mongo-downgrade -----------------------------------------------
    md = sub.add_parser("mongo-downgrade", help="Revert a single MongoDB migration.")
    md.add_argument(
        "name",
        help="Migration name, e.g. '0001_initial_indexes'.",
    )

    # -- mongo-status --------------------------------------------------
    sub.add_parser("mongo-status", help="Show MongoDB migration status.")

    return parser


def main() -> None:
    parser = _build_parser()
    args = parser.parse_args()

    command = args.command

    if command == "upgrade":
        db = args.db
        revision = args.revision
        if db == "all":
            asyncio.run(_upgrade_all(revision))
        elif db == "postgres":
            postgres_upgrade(revision)
        elif db == "mongo":
            asyncio.run(_mongo_upgrade())

    elif command == "status":
        asyncio.run(_status_all())

    elif command == "postgres-downgrade":
        postgres_downgrade(args.revision)

    elif command == "postgres-stamp":
        postgres_stamp(args.revision)

    elif command == "postgres-history":
        postgres_history()

    elif command == "mongo-downgrade":
        asyncio.run(_mongo_downgrade(args.name))

    elif command == "mongo-status":
        asyncio.run(_mongo_status())


if __name__ == "__main__":
    main()