from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User, UserRole


class DuplicateEmailError(Exception):
    """Raised when registration uses an email that already exists."""


class InvalidCredentialsError(Exception):
    """Raised when login credentials are invalid."""


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _create_user(
    db: Session,
    *,
    email: str,
    password: str,
    full_name: str,
    role: UserRole,
) -> User:
    normalized_email = _normalize_email(email)
    existing_user = db.scalar(select(User).where(User.email == normalized_email))
    if existing_user is not None:
        raise DuplicateEmailError

    user = User(
        email=normalized_email,
        password_hash=hash_password(password),
        full_name=full_name.strip(),
        role=role,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise DuplicateEmailError from exc

    db.refresh(user)
    return user


def register_user(
    db: Session,
    *,
    email: str,
    password: str,
    full_name: str,
) -> User:
    """Create a USER account with a hashed password."""
    return _create_user(
        db,
        email=email,
        password=password,
        full_name=full_name,
        role=UserRole.USER,
    )


def create_admin_user(
    db: Session,
    *,
    email: str,
    password: str,
    full_name: str,
) -> User:
    """Create an ADMIN account for the one-time bootstrap command."""
    return _create_user(
        db,
        email=email,
        password=password,
        full_name=full_name,
        role=UserRole.ADMIN,
    )


def authenticate_user(db: Session, *, email: str, password: str) -> User:
    """Return the user for valid credentials, otherwise raise a safe domain error."""
    user = db.scalar(select(User).where(User.email == _normalize_email(email)))
    if user is None or not verify_password(password, user.password_hash):
        raise InvalidCredentialsError
    return user


def issue_access_token(user: User, settings: Settings) -> tuple[str, int]:
    """Issue a short-lived access token and return it with its lifetime in seconds."""
    expires_delta = timedelta(minutes=settings.access_token_expire_minutes)
    token = create_access_token(
        user.id,
        secret=settings.jwt_secret_key.get_secret_value(),
        expires_delta=expires_delta,
        algorithm=settings.jwt_algorithm,
    )
    return token, int(expires_delta.total_seconds())
