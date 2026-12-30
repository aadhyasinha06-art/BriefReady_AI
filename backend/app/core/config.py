"""
BRIEFREADY Backend Configuration
Loads environment variables exclusively from backend/.env.
Never logs or exposes secret values.
"""

from functools import lru_cache
from pathlib import Path
import os

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_PATH = BACKEND_DIR / ".env"

# Load backend/.env explicitly so running uvicorn from any cwd works reliably
load_dotenv(dotenv_path=ENV_PATH)


class Settings:
    """Centralized runtime settings."""

    def __init__(self) -> None:
        self.app_name: str = os.getenv("APP_NAME", "BriefReady API")
        self.app_version: str = os.getenv("APP_VERSION", "2.0.0")
        self.environment: str = os.getenv("ENVIRONMENT", "development")

        # Gemini configuration (never hardcoded, never exposed to frontend)
        self.gemini_api_key: str = os.getenv("GEMINI_API_KEY", "").strip()
        self.gemini_model: str = os.getenv("GEMINI_MODEL", "").strip()
        self.gemini_max_attempts: int = int(os.getenv("GEMINI_MAX_ATTEMPTS", "3"))
        self.gemini_timeout_seconds: float = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "45"))

        # Database (lightweight SQLite stored under backend/data by default)
        default_db = f"sqlite:///{(BACKEND_DIR / 'briefready.db').as_posix()}"
        self.database_url: str = os.getenv("DATABASE_URL", default_db).strip() or default_db

        # CORS allowed origins (comma-separated in .env if customized)
        raw_origins = os.getenv(
            "ALLOWED_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
        )
        self.allowed_origins: list[str] = [o.strip() for o in raw_origins.split(",") if o.strip()]

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_model)

    @property
    def missing_gemini_vars(self) -> list[str]:
        missing: list[str] = []
        if not self.gemini_api_key:
            missing.append("GEMINI_API_KEY")
        if not self.gemini_model:
            missing.append("GEMINI_MODEL")
        return missing


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
