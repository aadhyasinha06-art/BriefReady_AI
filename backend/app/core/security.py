"""
Authentication and security helpers using Python standard library only.
- Password hashing: salted scrypt (no plaintext passwords ever stored).
- Session tokens: cryptographically random opaque tokens; only SHA-256 hash stored in DB.
- No hardcoded secrets.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.project import AuthSession, Project, User

SESSION_TTL_DAYS = 7
_bearer_scheme = HTTPBearer(auto_error=False)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt.encode("utf-8"),
        n=2**14,
        r=8,
        p=1,
        dklen=64,
    )
    return f"scrypt${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, salt, hex_dk = stored_hash.split("$", 2)
        if scheme != "scrypt":
            return False
        candidate = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt.encode("utf-8"),
            n=2**14,
            r=8,
            p=1,
            dklen=64,
        ).hex()
        return hmac.compare_digest(candidate, hex_dk)
    except Exception:
        return False


def generate_session_token() -> tuple[str, str, datetime]:
    raw_token = secrets.token_urlsafe(32)
    token_hash = hash_session_token(raw_token)
    expires_at = _utcnow() + timedelta(days=SESSION_TTL_DAYS)
    return raw_token, token_hash, expires_at


def hash_session_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _resolve_user_from_token(db: Session, raw_token: str) -> User | None:
    token_hash = hash_session_token(raw_token)
    sess = db.query(AuthSession).filter(AuthSession.token_hash == token_hash).first()
    if sess is None:
        return None

    expires = sess.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires <= _utcnow():
        db.delete(sess)
        db.commit()
        return None

    return db.get(User, sess.user_id)


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    if credentials is None or credentials.scheme.lower() != "bearer":
        return None
    return _resolve_user_from_token(db, credentials.credentials)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )
    user = _resolve_user_from_token(db, credentials.credentials)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or invalid. Please sign in again.",
        )
    return user


def is_admin(user: User) -> bool:
    """True only for explicitly assigned administrator accounts."""
    return (user.role or "").strip().lower() == "admin"


def get_owned_project_or_404(
    db: Session,
    project_id: int,
    current_user: User,
) -> Project:
    """
    Retrieve a project ONLY if it belongs to `current_user`.
    Returns 404 for missing, foreign, or ownerless legacy projects so normal
    accounts cannot enumerate or probe other users' project IDs.
    """
    project = db.get(Project, project_id)
    if project is None or project.owner_id is None or project.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found.",
        )
    return project


def get_manageable_project_or_error(
    db: Session,
    project_id: int,
    current_user: User,
) -> Project:
    """
    Used for explicit destructive/admin management operations:
    - Owner may manage their own project.
    - Admin may manage legacy ownerless projects (explicitly logged).
    - Foreign or non-admin ownerless access returns 404 to prevent ID enumeration.
    """
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    if project.owner_id == current_user.id:
        return project

    if project.owner_id is None and is_admin(current_user):
        return project

    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
