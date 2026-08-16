import json
import logging
import os
import re
import sys
from contextvars import ContextVar
from datetime import datetime, timezone
from typing import Any

correlation_id_var: ContextVar[str] = ContextVar("correlation_id", default="-")

SENSITIVE_KEYS = re.compile(
    r"(password|secret|token|jwt|authorization|api[-_]?key|credential)",
    re.IGNORECASE,
)
EMAIL_RE = re.compile(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+")
JWT_RE   = re.compile(
    r"(Bearer\s+)[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+"
)


def _redact(value: Any) -> Any:
    """Recursively redact sensitive values."""
    if isinstance(value, dict):
        return {k: "***" if SENSITIVE_KEYS.search(k) else _redact(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_redact(i) for i in value]
    if isinstance(value, str):
        value = JWT_RE.sub(r"\1***", value)
        value = EMAIL_RE.sub("***@***.***", value)
    return value


class SensitiveDataFilter(logging.Filter):
    """Strips passwords, tokens, JWTs and emails before emission."""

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
    """One JSON object per line – Promtail extracts labels from this."""

    SERVICE = os.getenv("SERVICE_NAME", "quickdesk-api")
    ENV     = os.getenv("ENVIRONMENT",  "development")

    EXTRAS = (
        "event", "ticket_id", "org_id", "user_id", "worker_id",
        "category_id", "service_id", "assignment_id",
        "duration_ms", "status_code", "method", "path",
    )

    def format(self, record: logging.LogRecord) -> str:
        log: dict[str, Any] = {
            "timestamp":      datetime.now(tz=timezone.utc).isoformat(),
            "level":          record.levelname,
            "logger":         record.name,
            "message":        record.getMessage(),
            "service_name":   self.SERVICE,
            "environment":    self.ENV,
            "correlation_id": correlation_id_var.get("-"),
        }
        if record.exc_info:
            log["exception"] = self.formatException(record.exc_info)
        for key in self.EXTRAS:
            if hasattr(record, key):
                log[key] = getattr(record, key)
        return json.dumps(log, ensure_ascii=False, default=str)


COLORS = {
    "DEBUG": "\033[36m", "INFO": "\033[32m",
    "WARNING": "\033[33m", "ERROR": "\033[31m", "CRITICAL": "\033[35m",
}
RESET = "\033[0m"
DIM   = "\033[2m"


class DevFormatter(logging.Formatter):
    """Coloured, human-readable format for local development."""

    def format(self, record: logging.LogRecord) -> str:
        c   = COLORS.get(record.levelname, "")
        cid = correlation_id_var.get("-")
        cid_s = f"{DIM}[{cid[:8]}]{RESET} " if cid != "-" else ""
        line = (
            f"{c}{record.levelname:<8}{RESET} "
            f"{DIM}{record.name}{RESET}  "
            f"{cid_s}{record.getMessage()}"
        )
        if record.exc_info:
            line += "\n" + self.formatException(record.exc_info)
        return line


def configure_logging() -> None:
    """
    Configure the root logger.
    """
    level_name = os.getenv("LOG_LEVEL", "INFO").upper()
    level      = getattr(logging, level_name, logging.INFO)
    is_prod    = os.getenv("ENVIRONMENT", "development").lower() == "production"

    fmt = JSONFormatter() if is_prod else DevFormatter()
    h   = logging.StreamHandler(sys.stdout)
    h.setFormatter(fmt)
    h.addFilter(SensitiveDataFilter())

    root = logging.getLogger()
    root.handlers.clear()
    root.addHandler(h)
    root.setLevel(level)

    for lib in ("uvicorn.access", "httpx", "passlib", "multipart"):
        logging.getLogger(lib).setLevel(logging.WARNING)

    logging.getLogger(__name__).info(
        "Logging configured level=%s environment=%s format=%s",
        level_name,
        "production" if is_prod else "development",
        "json"       if is_prod else "dev",
    )
