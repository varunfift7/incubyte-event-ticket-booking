import os
import sys
from collections.abc import Mapping

from pydantic import ValidationError
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import DatabaseSettings
from app.db.engine import create_database_engine
from app.db.session import create_session_factory
from app.models.user import User
from app.schemas.auth import RegisterRequest
from app.services.auth import DuplicateEmailError, create_admin_user

ENV_KEYS = ("ADMIN_EMAIL", "ADMIN_PASSWORD", "ADMIN_FULL_NAME")


class AdminBootstrapError(RuntimeError):
    """Raised when admin bootstrap input is missing or invalid, without echoing secrets."""


def create_admin_from_environment(session: Session, environ: Mapping[str, str]) -> User:
    """Create the first admin from environment values using normal auth validation."""
    values = {key: environ.get(key, "") for key in ENV_KEYS}
    missing = [key for key, value in values.items() if not value.strip()]
    if missing:
        raise AdminBootstrapError(f"Missing required environment variables: {', '.join(missing)}")

    try:
        payload = RegisterRequest(
            email=values["ADMIN_EMAIL"].strip(),
            password=values["ADMIN_PASSWORD"],
            full_name=values["ADMIN_FULL_NAME"].strip(),
        )
    except ValidationError as exc:
        raise AdminBootstrapError(
            "ADMIN_EMAIL, ADMIN_PASSWORD, or ADMIN_FULL_NAME is invalid"
        ) from exc

    return create_admin_user(
        session,
        email=str(payload.email),
        password=payload.password,
        full_name=payload.full_name,
    )


def main() -> int:
    try:
        settings = DatabaseSettings()
    except ValidationError:
        print("DATABASE_URL is missing or invalid.", file=sys.stderr)
        return 2

    engine = create_database_engine(settings.database_url)
    session_factory = create_session_factory(engine)
    session = session_factory()
    try:
        user = create_admin_from_environment(session, os.environ)
    except AdminBootstrapError as exc:
        print(str(exc), file=sys.stderr)
        return 2
    except DuplicateEmailError:
        print("An account with this email already exists.", file=sys.stderr)
        return 1
    except SQLAlchemyError:
        print(
            "Could not create the admin account because the database operation failed.",
            file=sys.stderr,
        )
        return 1
    finally:
        session.close()
        engine.dispose()

    print(f"Admin account created: {user.email}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
