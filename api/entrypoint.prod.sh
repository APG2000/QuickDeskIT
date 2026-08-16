#!/bin/sh
set -e

echo "▶ Running PostgreSQL migrations..."
alembic upgrade head
echo "✓ PostgreSQL migrations complete."

echo "▶ Starting API server..."
exec uvicorn src.main:app \
    --host 0.0.0.0 \
    --port 80 \
    --workers 4