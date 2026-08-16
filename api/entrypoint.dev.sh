#!/bin/sh
set -e

echo "▶ Running PostgreSQL migrations..."
uv run alembic upgrade head
echo "✓ PostgreSQL migrations complete."

echo "▶ Starting API server..."
exec uv run uvicorn src.main:app \
    --host 0.0.0.0 \
    --port 80 \
    --reload
