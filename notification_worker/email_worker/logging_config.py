import json
import logging
import os
import re
import sys
from datetime import datetime, timezone
from typing import Any

_SENSITIVE_KEYS = re.compile(
    r"(password|secret|token|jwt|authorization|api[-_]?key|credential)", re.IGNORECASE
)
_EMAIL_RE = re.compile(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+")


def _mask_email(email: str) -> str:
    if "@" not in email:
        return email

    local, domain = email.split("@", 1)
    visible = local[:3]
    return f"{visible}***@{domain}"


def _redact(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: "***" if _SENSITIVE_KEYS.search(k) else _redact(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_redact(i) for i in value]
    if isinstance(value, tuple):
        return tuple(_redact(i) for i in value)
    if isinstance(value, str):
        value = _EMAIL_RE.sub(lambda m: _mask_email(m.group(0)), value)
    return value


class SensitiveDataFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = _redact(record.msg)
        if record.args:
            try:
                record.args = _redact(record.args)
            except TypeError:
                pass
        return True


class JSONFormatter(logging.Formatter):
    _SERVICE = os.getenv("SERVICE_NAME", "quickdesk_email-worker_")
    _ENV = os.getenv("ENVIRONMENT", "development")

    def format(self, record: logging.LogRecord) -> str:
        log: dict[str, Any] = {
            "timestamp": datetime.now(tz=timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "service_name": self._SERVICE,
            "environment": self._ENV,
        }
        if record.exc_info:
            log["exception"] = self.formatException(record.exc_info)
        for key in ("event", "ticket_id", "org_id", "user_id", "event_type"):
            if hasattr(record, key):
                log[key] = getattr(record, key)
        return json.dumps(log, ensure_ascii=False, default=str)


_COLOURS = {
    "DEBUG": "\033[36m",
    "INFO": "\033[32m",
    "WARNING": "\033[33m",
    "ERROR": "\033[31m",
    "CRITICAL": "\033[35m",
}
_RESET = "\033[0m"
_DIM = "\033[2m"


class DevFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        c = _COLOURS.get(record.levelname, "")
        return f"{c}{record.levelname:<8}{_RESET} {_DIM}{record.name}{_RESET}  {record.getMessage()}"


def configure_worker_logging() -> None:
    """Call once at the top of email_worker/main.py."""
    level_name = os.getenv("LOG_LEVEL", "INFO").upper()
    level = getattr(logging, level_name, logging.INFO)
    is_prod = os.getenv("ENVIRONMENT", "development").lower() == "production"

    fmt = JSONFormatter() if is_prod else DevFormatter()
    h = logging.StreamHandler(sys.stdout)
    h.setFormatter(fmt)
    h.addFilter(SensitiveDataFilter())

    root = logging.getLogger()
    root.handlers.clear()
    root.addHandler(h)
    root.setLevel(level)

    for lib in ("pika", "urllib3"):
        logging.getLogger(lib).setLevel(logging.WARNING)

    logging.getLogger(__name__).info(
        "Worker logging configured level=%s format=%s",
        level_name, "json" if is_prod else "dev",
    )