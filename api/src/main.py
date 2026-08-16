import asyncio
import logging
import os
from contextlib import asynccontextmanager

import socketio
from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from src.core.db import init_db
from src.core.logging_config import configure_logging
from src.core.security import JWKSCache
from src.core.socketio_manager import sio
from src.integrations.sse.notification_stream import notification_stream_manager
from src.middleware.file_size_limit import FileSizeLimitMiddleware
from src.middleware.request_logging import RequestLoggingMiddleware
from src.models import organization as organization_model, user as user_model
from src.models.worker_specialization import WorkerProfile, WorkerSpecialization
from src.routers import (
    CategoryControler,
    PushNotificationControler,
    ServicesControler,
    forms,
    health,
    messages,
    organization,
    role,
    ticket,
    user,
    userNotificationsControler,
    worker_specializations,
)
from src.scripts.seed_data_bud_ua import main as seed_data_bud_ua
from src.routers import gdpr
from src.routers import sla
from src.routers import analytics
from src.services.TicketServices import event_publisher as ticket_event_publisher
from src.services.messageService import event_publisher as message_event_publisher

KC_INTERNAL = os.getenv("KEYCLOAK_BASE_URL_INTERNAL")
cors_env = os.getenv("CORS_ORIGINS", "http://localhost:5173")
CORS_ORIGINS = [o.strip() for o in cors_env.split(",") if o.strip()]
IS_PRODUCTION = os.getenv("ENVIRONMENT", "development").lower() == "production"


configure_logging()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):

    if IS_PRODUCTION:
        await init_db()
        configure_logging()

    try:
        from src.migrations.mongo_runner import run_mongo_migrations
        await run_mongo_migrations()
    except Exception as exc:
        if not IS_PRODUCTION:
            logger.warning(
                "MongoDB migrations could not be applied (non-production). Error: %s",
                exc,
            )
        else:
            logger.exception("MongoDB migrations failed in production.")
            raise

    notification_stream_manager.set_loop(asyncio.get_running_loop())
    await notification_stream_manager.startup()
    
    if hasattr(sio.manager, "initialize"):
        try:
            result = sio.manager.initialize()
            # se for coroutine awaita, senão é síncrono
            if asyncio.iscoroutine(result):
                await result
            logger.info("socketio.manager_initialized mode=aiopika")
        except Exception:
            logger.exception(
                "socketio.manager_init_failed — AsyncAioPikaManager não disponível, "
                "emit entre workers não vai funcionar"
            )
    else:
        logger.error(
            "socketio.manager_unavailable — nenhum client_manager configurado, "
            "socketio corre em modo single-instance sem suporte multi-worker"
        )
    try:
        await asyncio.get_running_loop().run_in_executor(None, JWKSCache.getkeys)
        logger.info("jwks.cache_warmed")
    except Exception:
        logger.warning("jwks.cache_warm_failed — first WS connection may be slow")

    if not IS_PRODUCTION:
        await seed_data_bud_ua()

    logger.info(
        "QuickDesk API startup complete environment=%s",
        "production" if IS_PRODUCTION else "development",
    )

    yield

    await notification_stream_manager.shutdown()
    notification_stream_manager.clear()
    await ticket_event_publisher.close()
    await message_event_publisher.close()

    logger.info("QuickDesk API shutdown")


fastapi_app = FastAPI(
    title="QuickDesk API",
    summary="API to serve QuickDesk Frontend.",
    openapi_url=None if IS_PRODUCTION else "/openapi.json",
    docs_url=None if IS_PRODUCTION else "/api/docs",
    lifespan=lifespan,
)

fastapi_app.add_middleware(RequestLoggingMiddleware)

fastapi_app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*", "X-Correlation-ID"],
)

fastapi_app.add_middleware(FileSizeLimitMiddleware)


@fastapi_app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@fastapi_app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": exc.errors()},
    )


@fastapi_app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception(
        "Unhandled exception on %s %s",
        request.method,
        request.url.path,
        exc_info=exc,
    )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected error occurred. Please try again later."},
    )


@fastapi_app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok"}


# ── Routers ───────────────────────────────────────────────────────────────────

fastapi_app.include_router(user.router, prefix="/api/users", tags=["users"])
fastapi_app.include_router(ServicesControler.router, prefix="/api/services", tags=["services"])
fastapi_app.include_router(CategoryControler.router, prefix="/api/categories", tags=["categories"])
fastapi_app.include_router(organization.router, prefix="/api/organizations", tags=["organizations"])
fastapi_app.include_router(ticket.router, prefix="/api/tickets", tags=["tickets"])
fastapi_app.include_router(health.router)
fastapi_app.include_router(forms.router, prefix="/api/forms", tags=["forms"])
fastapi_app.include_router(messages.router, prefix="/api/messages", tags=["messages"])
fastapi_app.include_router(role.router, prefix="/api/roles", tags=["roles"])
fastapi_app.include_router(worker_specializations.router, prefix="/api/worker-specializations", tags=["worker-specializations"])
fastapi_app.include_router(userNotificationsControler.router, prefix="/api/user-notifications-settings", tags=["user-notifications-settings"])
fastapi_app.include_router(PushNotificationControler.router, prefix="/api/notifications", tags=["notifications"])
fastapi_app.include_router(gdpr.router, prefix="/api/gdpr", tags=["gdpr"])
fastapi_app.include_router(sla.router, prefix="/api/sla", tags=["sla"])
fastapi_app.include_router(analytics.router, prefix="/api/analytics", tags=["analytics"])

app = socketio.ASGIApp(sio, other_asgi_app=fastapi_app)