"""
BRIEFREADY API — Rebuilt FastAPI Entrypoint
"""

from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import analysis, auth, features, health, projects, roadmap
from app.core.config import get_settings
from app.core.logging import setup_logging
from app.database.session import init_db

setup_logging()
logger = logging.getLogger("briefready.main")
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Starting %s v%s", settings.app_name, settings.app_version)
    init_db()
    if settings.gemini_configured:
        logger.info("Gemini configured (model=%s)", settings.gemini_model)
    else:
        logger.warning(
            "Gemini NOT configured. Missing env var(s): %s. Add them to backend/.env",
            ", ".join(settings.missing_gemini_vars),
        )
    yield
    logger.info("Shutting down %s", settings.app_name)


app = FastAPI(
    title=settings.app_name,
    description="AI-powered Project Requirement Intelligence Platform powered by Google Gemini",
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-BriefReady-Error-Kind", "X-BriefReady-Failed-Module"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled exception: %s", type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected internal server error occurred."},
    )


@app.get("/")
def home():
    return {
        "message": "Welcome to BriefReady API",
        "status": "running",
        "docs": "/docs",
        "health": "/api/health",
    }


app.include_router(health.router, prefix="/api", tags=["Health"])
app.include_router(auth.router, prefix="/api", tags=["Authentication"])
app.include_router(analysis.router, prefix="/api", tags=["Request Analyzer"])
app.include_router(projects.router, prefix="/api", tags=["Projects"])
app.include_router(roadmap.router, prefix="/api", tags=["Roadmap"])
app.include_router(features.router, prefix="/api", tags=["Extended Features"])
