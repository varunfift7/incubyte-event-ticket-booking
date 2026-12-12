from datetime import UTC, datetime, timedelta

import jwt
from jwt import InvalidTokenError as JWTInvalidTokenError
from pwdlib import PasswordHash
from pwdlib.exceptions import PwdlibError

DEFAULT_ACCESS_TOKEN_EXPIRE_MINUTES = 30

_password_hash = PasswordHash.recommended()


class InvalidTokenError(ValueError):
    """Raised when an access token is invalid, expired, or malformed."""


def hash_password(password: str) -> str:
    """Hash a password using the recommended memory-hard password hasher."""
    return _password_hash.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a password against a hash without leaking hash-library errors."""
    try:
        return _password_hash.verify(password, password_hash)
    except PwdlibError:
        return False


def create_access_token(
    user_id: int,
    *,
    secret: str,
    expires_delta: timedelta | None = None,
    algorithm: str = "HS256",
) -> str:
    """Create a signed access token whose subject is the user id."""
    now = datetime.now(UTC)
    expires_at = now + (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=DEFAULT_ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": expires_at,
    }
    return jwt.encode(payload, secret, algorithm=algorithm)


def decode_access_token(
    token: str,
    *,
    secret: str,
    algorithm: str = "HS256",
) -> int:
    """Validate a token and return its user id subject."""
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=[algorithm],
            options={"require": ["exp", "sub"]},
        )
        return int(payload["sub"])
    except (JWTInvalidTokenError, KeyError, TypeError, ValueError) as exc:
        raise InvalidTokenError("Invalid or expired access token") from exc
