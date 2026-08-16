import logging
import secrets
import time

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from src.core.logging_config import correlation_id_var

logger = logging.getLogger("quickdesk.http")

HEALTH_PATHS = frozenset({"/health", "/api/health"})


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        correlation_id = secrets.token_hex(8) 
        token = correlation_id_var.set(correlation_id)

        is_health = request.url.path in HEALTH_PATHS
        log_level = logging.DEBUG if is_health else logging.INFO

        logger.log(
            log_level,
            "request.start method=%s path=%s",
            request.method,
            request.url.path,
            extra={
                "event":  "request.start",
                "method": request.method,
                "path":   request.url.path,
            },
        )

        start = time.perf_counter()
        try:
            response: Response = await call_next(request)
        except Exception as exc:
            duration_ms = round((time.perf_counter() - start) * 1000, 1)
            logger.exception(
                "request.error method=%s path=%s duration_ms=%s",
                request.method,
                request.url.path,
                duration_ms,
                extra={
                    "event":       "request.error",
                    "method":      request.method,
                    "path":        request.url.path,
                    "duration_ms": duration_ms,
                },
            )
            raise
        finally:
            correlation_id_var.reset(token)

        duration_ms = round((time.perf_counter() - start) * 1000, 1)
        response.headers["X-Correlation-ID"] = correlation_id

        logger.log(
            log_level,
            "request.end method=%s path=%s status=%s duration_ms=%s",
            request.method,
            request.url.path,
            response.status_code,
            duration_ms,
            extra={
                "event":       "request.end",
                "method":      request.method,
                "path":        request.url.path,
                "status_code": response.status_code,
                "duration_ms": duration_ms,
            },
        )

        return response
