"""Simple in-memory session authentication with default user credentials."""

from __future__ import annotations

import secrets
from fastapi import HTTPException, Header

DEFAULT_USER_ID = "user"
DEFAULT_PASSWORD = "password"

_active_tokens: dict[str, str] = {}


def authenticate(user_id: str, password: str) -> str:
    """Validate credentials and return a new session token."""
    if user_id == DEFAULT_USER_ID and password == DEFAULT_PASSWORD:
        token = secrets.token_urlsafe(32)
        _active_tokens[token] = user_id
        return token
    raise HTTPException(status_code=401, detail="Invalid User ID or Password")


def logout(token: str | None) -> None:
    """Invalidate an existing session token if present."""
    if token and token in _active_tokens:
        del _active_tokens[token]


def verify_token(authorization: str | None = Header(default=None)) -> str:
    """FastAPI dependency validating a Bearer token."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required")
    token = authorization.removeprefix("Bearer ").strip()
    user_id = _active_tokens.get(token)
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    return user_id


def clear_sessions() -> None:
    """Clear all active sessions (used in tests)."""
    _active_tokens.clear()
