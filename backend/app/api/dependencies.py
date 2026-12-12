from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import Engine
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import InvalidTokenError, decode_access_token
from app.models.user import User, UserRole

bearer_scheme = HTTPBearer(auto_error=False)


def get_engine(request: Request) -> Engine:
    """Provide the application's database engine, allowing test overrides."""
    return request.app.state.engine


def get_settings(request: Request) -> Settings:
    """Provide the application's validated settings."""
    return request.app.state.settings


def get_db(request: Request) -> Iterator[Session]:
    """Provide a database session scoped to one request."""
    session_factory = request.app.state.session_factory
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


def _authentication_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    """Validate the bearer token and load the current user from PostgreSQL."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise _authentication_error()

    settings = get_settings(request)
    try:
        user_id = decode_access_token(
            credentials.credentials,
            secret=settings.jwt_secret_key.get_secret_value(),
            algorithm=settings.jwt_algorithm,
        )
    except InvalidTokenError:
        raise _authentication_error() from None

    user = db.get(User, user_id)
    if user is None:
        raise _authentication_error()

    return user


def require_admin(
    user: Annotated[User, Depends(get_current_user)],
) -> User:
    """Require the current database user to have the ADMIN role."""
    if user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return user
