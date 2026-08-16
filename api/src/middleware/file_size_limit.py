from fastapi import Request, HTTPException, Response
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse
from src.core.settings import settings
import os


class FileSizeLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if request.method in ["POST", "PUT", "PATCH"]:
            content_length = request.headers.get("content-length")

            if content_length and int(content_length) > settings.MAX_FILE_SIZE_BYTES:
                # Pegue a origem permitida do ambiente/config
                cors_env = os.getenv("CORS_ORIGINS", "http://localhost:5173")
                allowed_origins = [o.strip() for o in cors_env.split(",") if o.strip()]
                origin = request.headers.get("origin")
                allow_origin = origin if origin in allowed_origins or "*" in allowed_origins else allowed_origins[0]

                response = JSONResponse(
                    status_code=413,
                    content={"detail": f"File size limit exceeded: {settings.MAX_FILE_SIZE_MB}MB"},
                )
                response.headers["Access-Control-Allow-Origin"] = allow_origin
                response.headers["Vary"] = "Origin"
                response.headers["Access-Control-Allow-Credentials"] = "true"
                return response

        return await call_next(request)
