# Database Migrations — QuickDesk

QuickDesk uses **two independent migration systems**, one per database engine:

| Database   | Tool                        | Location                          |
|------------|-----------------------------|-----------------------------------|
| PostgreSQL | Alembic (standard)          | `api/alembic/`                    |
| MongoDB    | Custom Python runner        | `api/src/migrations/mongo/`       |

Both systems run automatically on application startup.  They can also be
triggered manually through the CLI at `api/src/migrations/run.py`.

---

## Table of Contents

- [Database Migrations — QuickDesk](#database-migrations--quickdesk)
  - [Table of Contents](#table-of-contents)
  - [1. How migrations run at startup](#1-how-migrations-run-at-startup)
  - [2. PostgreSQL — Alembic](#2-postgresql--alembic)
    - [2.1 Creating a new migration](#21-creating-a-new-migration)
    - [2.2 Running migrations manually](#22-running-migrations-manually)
    - [2.3 Reverting migrations (rollback)](#23-reverting-migrations-rollback)
    - [2.4 Existing databases (pre-migration)](#24-existing-databases-pre-migration)
  - [3. MongoDB — custom runner](#3-mongodb--custom-runner)
    - [3.1 Creating a new migration](#31-creating-a-new-migration)
    - [3.2 Running migrations manually](#32-running-migrations-manually)
    - [3.3 Reverting a migration (rollback)](#33-reverting-a-migration-rollback)
  - [4. CLI reference](#4-cli-reference)
  - [5. CI / CD integration](#5-ci--cd-integration)
    - [Continuous Integration (GitHub Actions)](#continuous-integration-github-actions)
    - [Production deployment](#production-deployment)
  - [6. Safeguards and failure handling](#6-safeguards-and-failure-handling)
    - [PostgreSQL](#postgresql)
    - [MongoDB](#mongodb)
  - [7. Troubleshooting](#7-troubleshooting)
    - [`alembic: command not found`](#alembic-command-not-found)
    - [`ModuleNotFoundError: No module named 'src'`](#modulenotfounderror-no-module-named-src)
    - [`FATAL: environment variable POSTGRES_SERVER not set`](#fatal-environment-variable-postgres_server-not-set)
    - [`Target database is not up to date` or `Can't locate revision`](#target-database-is-not-up-to-date-or-cant-locate-revision)
    - [MongoDB migration stuck as `failed`](#mongodb-migration-stuck-as-failed)

---

## 1. How migrations run at startup

`src/core/db.py → init_db()` runs PostgreSQL migrations automatically when
the FastAPI lifespan starts.

`src/main.py → lifespan()` then calls `run_mongo_migrations()` from
`src/migrations/mongo_runner.py`.

**Concurrency safety:** Alembic acquires a PostgreSQL advisory lock during
the migration run, so multiple uvicorn workers starting simultaneously will
not race each other.  The MongoDB runner is inherently sequential (one
document is upserted per migration in the `_migrations` collection).

**CI / environments without MongoDB:** If MongoDB is unreachable in a
non-production environment (e.g. a CI job that only provisions PostgreSQL),
the MongoDB migration failure is logged as a warning and startup continues.
In production, a MongoDB migration failure aborts startup.

---

## 2. PostgreSQL — Alembic

All commands must be run from the **`api/` directory** with the project's
environment active.

```bash
cd api/
```

### 2.1 Creating a new migration

> **Regra fundamental:** alterar um modelo SQLModel **não modifica a base de
> dados automaticamente**.  O modelo Python e o schema da base de dados são
> coisas independentes — têm de ser mantidos em sincronia manualmente através
> de migrações.  Se adicionares um campo ao modelo sem criar uma migração, o
> campo não existirá na tabela e a app falhará em runtime.

O par **alteração de modelo + ficheiro de migração** deve andar sempre junto
no mesmo commit.

**Fluxo correcto para qualquer alteração de schema:**

```
1. Alterar o modelo em src/models/
2. Gerar a migração com --autogenerate
3. Rever o ficheiro gerado
4. Commitar modelo + migração juntos
5. No próximo arranque a migração aplica-se automaticamente
```

**Passo 1 — Alterar o modelo** (exemplo: adicionar campo a `TicketBase`)

```python
# src/models/Ticket.py
class TicketBase(SQLModel, table=True):
    ...
    priority_override: Optional[str] = None  # campo novo
```

**Passo 2 — Gerar a migração** (com o docker compose a correr):

```bash
docker exec quickdesk-api uv run alembic revision --autogenerate -m "add priority_override to ticketbase"
```

Ou fora do container, a partir de `api/`:

```bash
uv run alembic revision --autogenerate -m "add priority_override to ticketbase"
```

Alembic compara o modelo actual com o schema real da base de dados e gera
o ficheiro com `upgrade()` e `downgrade()` preenchidos automaticamente:

```python
def upgrade() -> None:
    op.add_column("ticketbase",
        sa.Column("priority_override", sa.String(), nullable=True)
    )

def downgrade() -> None:
    op.drop_column("ticketbase", "priority_override")
```

**Passo 3 — Rever sempre o ficheiro gerado** antes de commitar.  O
`--autogenerate` não detecta tudo:

| Detecta automaticamente | Não detecta |
|---|---|
| Tabelas novas / removidas | Renomeações de colunas (aparece como drop + add — perda de dados) |
| Colunas novas / removidas | `server_default` em colunas existentes |
| Alterações de tipo | Check constraints |
| Índices novos / removidos | Alterações em stored procedures |

> **Atenção a renomeações:** se renomeares um campo no modelo, o autogenerate
> gera um `drop_column` + `add_column`, o que apaga os dados dessa coluna.
> Nesse caso edita o ficheiro manualmente e usa `op.alter_column()` em vez disso.

**Passo 4 — No próximo build, a migração aplica-se automaticamente:**

```bash
docker compose -f docker-compose.dev.yml up --build api
```

Migration files are created in `alembic/versions/` with the naming pattern:

```
YYYYMMDD_<revisionID>_<slug>.py
```

### 2.2 Running migrations manually

```bash
# Apply all pending migrations
uv run alembic upgrade head

# Apply up to a specific revision
uv run alembic upgrade d3a8b2c4e5f6

# Show the current revision the database is on
uv run alembic current

# Show the full revision history
uv run alembic history --verbose
```

Or via the unified CLI:

```bash
uv run python -m src.migrations.run upgrade --db postgres
uv run python -m src.migrations.run status
```

### 2.3 Reverting migrations (rollback)

```bash
# Revert the last applied migration
uv run alembic downgrade -1

# Revert to a specific revision (exclusive — the target revision is NOT reverted)
uv run alembic downgrade d3a8b2c4e5f6

# Revert ALL migrations (dangerous — drops all tables)
uv run alembic downgrade base
```

Or via the CLI:

```bash
uv run python -m src.migrations.run postgres-downgrade -1
uv run python -m src.migrations.run postgres-downgrade d3a8b2c4e5f6
```

> **Warning:** `downgrade base` drops every application table.  Never run
> this in production unless you have a verified backup.

### 2.4 Existing databases (pre-migration)

If the database was created before migration support was added (via
`SQLModel.metadata.create_all()`), the `alembic_version` table will not
exist.

**Automatic handling at startup:** `init_db()` detects this case (tables
present, no `alembic_version`) and stamps the database at `head` without
running any DDL.  No manual intervention is required for development
environments.

**Manual approach (recommended for production):**

1. Verify your database schema matches the initial migration:
   ```bash
   uv run alembic upgrade head --sql   # preview SQL that would run
   ```
2. If the schema matches, stamp the database:
   ```bash
   uv run alembic stamp head
   # or
   uv run python -m src.migrations.run postgres-stamp head
   ```
3. Future migrations will apply incrementally from this point.

---

## 3. MongoDB — custom runner

Migration files live in `src/migrations/mongo/` and are named with a
zero-padded numeric prefix for deterministic ordering:

```
0001_initial_indexes.py
0002_add_some_index.py
```

Applied migrations are tracked in the `_migrations` collection of the
`quickdesk` database.

### 3.1 Creating a new migration

1. Create a new file in `src/migrations/mongo/` following the naming convention.
2. The file must export:

```python
description = "Human-readable description of what this migration does"

async def up(db) -> None:
    """Apply the migration.  db is an AsyncIOMotorDatabase instance."""
    await db["some_collection"].create_index("some_field", name="idx_name")

async def down(db) -> None:
    """Revert the migration."""
    await db["some_collection"].drop_index("idx_name")
```

3. The runner discovers and executes files in lexicographic order.  The
   numeric prefix guarantees stable ordering across systems.

### 3.2 Running migrations manually

```bash
# Apply all pending MongoDB migrations
uv run python -m src.migrations.run upgrade --db mongo

# Show MongoDB migration status
uv run python -m src.migrations.run mongo-status
```

### 3.3 Reverting a migration (rollback)

MongoDB rollbacks are **manual and explicit**.  There is no automatic
cascade — you must revert migrations in the correct order yourself.

```bash
uv run python -m src.migrations.run mongo-downgrade 0002_add_some_index
uv run python -m src.migrations.run mongo-downgrade 0001_initial_indexes
```

After a successful rollback, the tracking document is removed from the
`_migrations` collection so the migration can be re-applied later.

---

## 4. CLI reference

All commands run from `api/`:

```bash
# Apply all migrations (Postgres + Mongo)
uv run python -m src.migrations.run upgrade

# Apply only PostgreSQL migrations (optionally to a specific revision)
uv run python -m src.migrations.run upgrade --db postgres [revision]

# Apply only MongoDB migrations
uv run python -m src.migrations.run upgrade --db mongo

# Show current state for both databases
uv run python -m src.migrations.run status

# Revert PostgreSQL migration(s)
uv run python -m src.migrations.run postgres-downgrade -1
uv run python -m src.migrations.run postgres-downgrade <revision-id>

# Stamp PostgreSQL without running DDL (for pre-migration databases)
uv run python -m src.migrations.run postgres-stamp head

# Show Alembic revision history
uv run python -m src.migrations.run postgres-history

# Revert a MongoDB migration
uv run python -m src.migrations.run mongo-downgrade <migration-name>

# Show MongoDB migration status
uv run python -m src.migrations.run mongo-status
```

For full Alembic control:

```bash
uv run alembic --help
uv run alembic upgrade head
uv run alembic downgrade -1
uv run alembic current
uv run alembic history --verbose
uv run alembic revision --autogenerate -m "description"
uv run alembic stamp head
uv run alembic upgrade head --sql    # preview SQL without applying
```

---

## 5. CI / CD integration

### Continuous Integration (GitHub Actions)

The existing `build.yml` workflow provisions a PostgreSQL service.
Migrations run automatically when the FastAPI `TestClient` is created in
`conftest.py`, which triggers the application lifespan.

No workflow changes are required.  MongoDB migrations log a warning and are
skipped gracefully when MongoDB is not provisioned.

### Production deployment

**Recommended pattern — migrations before rolling restart:**

```bash
# 1. Run migrations once before starting new app instances.
uv run python -m src.migrations.run upgrade

# 2. Start / restart app instances.
uvicorn src.main:app --host 0.0.0.0 --port 80 --workers 4
```

This ensures the schema is ready before any request is served and avoids
the locking overhead on every worker startup.

**Alternative — let the app run migrations on startup:**

The application already does this automatically.  For a single-worker
deployment or Docker Compose setup, this is sufficient.  Alembic's advisory
lock handles the concurrent-worker case.

**Docker Compose (development):**

No changes to `docker-compose.dev.yml` are required.  Migrations run on
`api` container startup.

---

## 6. Safeguards and failure handling

### PostgreSQL

| Scenario | Behaviour |
|---|---|
| Fresh database | `alembic upgrade head` creates all tables |
| Pre-migration database (tables exist, no `alembic_version`) | Automatically stamped at `head`; no DDL run |
| Partially-migrated database | Only pending revisions are applied |
| Migration raises an exception | Exception is logged and re-raised; startup is aborted |
| Concurrent workers | Alembic advisory lock prevents double-apply |
| `downgrade base` in production | Supported by the tool but **strongly discouraged** without a backup |

### MongoDB

| Scenario | Behaviour |
|---|---|
| Migration succeeds | Document `{name, status: "applied", applied_at}` upserted in `_migrations` |
| Migration raises an exception | Document `{name, status: "failed", error: "…"}` upserted; exception re-raised |
| Migration previously failed | Its document remains in `_migrations` with `status: "failed"`; the runner will attempt it again on the next startup |
| MongoDB unreachable (non-production) | Warning logged; startup continues |
| MongoDB unreachable (production) | Exception propagated; startup aborted |
| `down()` raises during rollback | Exception logged and re-raised; tracking document is NOT deleted |

---

## 7. Troubleshooting

### `alembic: command not found`

Run via `uv run`:
```bash
uv run alembic upgrade head
```

### `ModuleNotFoundError: No module named 'src'`

Make sure you are running from the `api/` directory and that `uv sync` has
been run:
```bash
cd api/
uv sync
uv run alembic upgrade head
```

### `FATAL: environment variable POSTGRES_SERVER not set`

The migration CLI imports `src.core.settings`.  Either export the required
environment variables or place an `.env` file in `api/` (see `.env.example`).

### `Target database is not up to date` or `Can't locate revision`

Run `alembic current` to inspect the database's current revision and
`alembic history` to see the revision chain.  Use `alembic stamp <rev>` to
correct a mismatch caused by manual schema changes.

### MongoDB migration stuck as `failed`

Inspect the `_migrations` collection:
```js
db._migrations.find({ status: "failed" })
```
Fix the root cause (e.g. MongoDB connectivity, schema conflict), then the
runner will retry the failed migration on the next startup.

To manually clear a stuck record and revert state:
```bash
uv run python -m src.migrations.run mongo-downgrade <migration-name>
```