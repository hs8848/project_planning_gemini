"""Unit tests for authentication."""

import pytest
from fastapi import HTTPException

from app.auth import authenticate, clear_sessions, logout, verify_token


def setup_function() -> None:
    clear_sessions()


def test_authenticate_valid_credentials() -> None:
    token = authenticate("user", "password")
    assert isinstance(token, str) and len(token) > 10
    assert verify_token(f"Bearer {token}") == "user"


def test_authenticate_invalid_credentials() -> None:
    with pytest.raises(HTTPException) as exc:
        authenticate("admin", "wrong")
    assert exc.value.status_code == 401


def test_verify_token_missing_or_invalid() -> None:
    with pytest.raises(HTTPException) as exc1:
        verify_token(None)
    assert exc1.value.status_code == 401

    with pytest.raises(HTTPException) as exc2:
        verify_token("Bearer invalid-token")
    assert exc2.value.status_code == 401

    with pytest.raises(HTTPException) as exc3:
        verify_token("Basic abc")
    assert exc3.value.status_code == 401


def test_logout_invalidates_token() -> None:
    token = authenticate("user", "password")
    logout(token)
    with pytest.raises(HTTPException) as exc:
        verify_token(f"Bearer {token}")
    assert exc.value.status_code == 401


def test_logout_none_safe() -> None:
    logout(None)
    logout("nonexistent")
