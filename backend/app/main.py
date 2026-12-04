"""PATCHPILOT FastAPI application."""
from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.routes import router

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

# CORS origins — only allow the frontend dev server and production build
ALLOWED_ORIGINS = os.environ.get(
    "CORS_ORIGINS",
    "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173",
).split(",")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("PATCHPILOT API starting up...")
    try:
        from .services import repository as repo_svc
        repo_svc.load_demo_repository()
        logger.info("Demo repository loaded successfully")
    except Exception as e:
        logger.warning(f"Could not pre-load demo repository: {e}")
    yield
    # Shutdown
    logger.info("PATCHPILOT API shutting down.")


app = FastAPI(
    title="PATCHPILOT API",
    description="Intelligent codebase dependency and change impact analysis",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type", "Accept"],
)

app.include_router(router, prefix="/api")
