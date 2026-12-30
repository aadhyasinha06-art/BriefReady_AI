"""SQLite + SQLAlchemy session management for BriefReady."""

from collections.abc import Generator

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


settings = get_settings()

connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args, future=True)

if settings.database_url.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


def _ensure_sqlite_columns() -> None:
    """Apply safe, idempotent additive column migrations without touching existing rows."""
    if not settings.database_url.startswith("sqlite"):
        return

    with engine.begin() as conn:
        art_columns = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(project_artifacts)")).fetchall()
        }
        if art_columns and "studio_brief_json" not in art_columns:
            conn.execute(
                text("ALTER TABLE project_artifacts ADD COLUMN studio_brief_json TEXT")
            )

        proj_columns = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(projects)")).fetchall()
        }
        if proj_columns and "owner_id" not in proj_columns:
            conn.execute(
                text("ALTER TABLE projects ADD COLUMN owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL")
            )


def init_db() -> None:
    """Create database tables if they do not yet exist and apply additive migrations."""
    from app.models import project as _project_models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    _ensure_sqlite_columns()


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
