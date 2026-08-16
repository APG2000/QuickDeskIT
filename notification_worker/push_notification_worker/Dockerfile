FROM python:3.12.13-slim-bookworm

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY notification_worker/push_notification_worker/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY notification_worker/push_notification_worker /app

COPY api/src /app/src

COPY notification_worker/push_notification_worker/core/db.py /app/src/core/db.py

RUN groupadd -r worker && useradd -r -g worker worker \
  && chown -R worker:worker /app

USER worker

CMD ["python", "main.py"]
