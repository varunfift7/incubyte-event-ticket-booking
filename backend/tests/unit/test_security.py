from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app.core.security import (
    InvalidTokenError,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)

JWT_SECRET = "phase2-test-jwt-secret-0123456789abcdef"
PASSWORD = "CorrectHorseBatteryStaple1"


def test_hash_password_is_not_plaintext_and_verifies() -> None:
    password_hash = hash_password(PASSWORD)

    assert password_hash != PASSWORD
    assert verify_password(PASSWORD, password_hash) is True
    assert verify_password("wrong-password", password_hash) is False


def test_hash_password_uses_a_unique_salt() -> None:
    first_hash = hash_password(PASSWORD)
    second_hash = hash_password(PASSWORD)

    assert first_hash != second_hash
    assert verify_password(PASSWORD, first_hash) is True
    assert verify_password(PASSWORD, second_hash) is True


def test_create_and_decode_access_token_round_trip() -> None:
    token = create_access_token(42, secret=JWT_SECRET)

    assert decode_access_token(token, secret=JWT_SECRET) == 42


def test_decode_access_token_rejects_expired_token() -> None:
    token = create_access_token(
        42,
        secret=JWT_SECRET,
        expires_delta=timedelta(seconds=-1),
    )

    with pytest.raises(InvalidTokenError):
        decode_access_token(token, secret=JWT_SECRET)


def test_decode_access_token_rejects_wrong_secret() -> None:
    token = create_access_token(42, secret=JWT_SECRET)

    with pytest.raises(InvalidTokenError):
        decode_access_token(token, secret="different-secret-0123456789abcdef")


def test_decode_access_token_rejects_tampered_token() -> None:
    token = create_access_token(42, secret=JWT_SECRET)

    with pytest.raises(InvalidTokenError):
        decode_access_token(f"{token}tampered", secret=JWT_SECRET)


def test_decode_access_token_requires_subject_and_expiry() -> None:
    now = datetime.now(UTC)
    token_without_subject = jwt.encode(
        {"exp": now + timedelta(minutes=5)},
        JWT_SECRET,
        algorithm="HS256",
    )
    token_without_expiry = jwt.encode(
        {"sub": "42"},
        JWT_SECRET,
        algorithm="HS256",
    )

    with pytest.raises(InvalidTokenError):
        decode_access_token(token_without_subject, secret=JWT_SECRET)

    with pytest.raises(InvalidTokenError):
        decode_access_token(token_without_expiry, secret=JWT_SECRET)
