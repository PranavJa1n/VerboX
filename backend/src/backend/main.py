# Fast API entrypoints

import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.api.router import api_router

app = FastAPI(title="verboX Control Plane", version="1.0.0")

_default_origins = [
    "https://verbox.akshatcodes.me",
    "https://verbox-tau.vercel.app",
    "http://localhost:3000",
]
_extra_origins = [
    o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys([*_default_origins, *_extra_origins])),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok"}


app.include_router(api_router, prefix="/api/v1")