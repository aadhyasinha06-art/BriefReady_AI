"""Health & readiness endpoint."""

from fastapi import APIRouter
from app.core.config import get_settings

router = APIRouter()


@router.get("/health")
def health_check():
    settings = get_settings()
    return {
        "status": "healthy",
        "application": "BriefReady",
        "version": settings.app_version,
        "gemini_configured": settings.gemini_configured,
        "gemini_model": settings.gemini_model if settings.gemini_model else None,
        "missing_env": settings.missing_gemini_vars,
    }
