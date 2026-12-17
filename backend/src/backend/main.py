import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.api.router import api_router
from backend.mongo_util.mongo_client import mongo_client


@asynccontextmanager
async def lifespan(app):
    await mongo_client.prepare_indexes()
    yield
    await mongo_client.close()


app = FastAPI(title="VerboX Control Plane", version="1.1.0", lifespan=lifespan)
origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]
if origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_methods=["GET", "PUT", "POST"],
        allow_headers=["Authorization", "Content-Type", "X-API-Key"],
    )


@app.middleware("http")
async def security_headers(request: Request, call_next):
    if request.method in {"POST", "PUT"}:
        size = 0
        chunks = []
        async for chunk in request.stream():
            size += len(chunk)
            if size > 128 * 1024:
                return JSONResponse({"detail": "Request exceeds 128 KiB"}, status_code=413)
            chunks.append(chunk)
        request._body = b"".join(chunks)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    # FastAPI's default error includes the original input, including passwords.
    error = exc.errors()[0]
    field = str(error["loc"][-1]) if error["loc"] else "input"
    return JSONResponse({"detail": f"Invalid {field}. {error['msg']}"}, status_code=422)


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok"}


app.include_router(api_router, prefix="/api/v1")
