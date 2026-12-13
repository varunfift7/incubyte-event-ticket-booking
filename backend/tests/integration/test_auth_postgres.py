from collections.abc import Iterator
from datetime import timedelta
from typing import Annotated

import jwt
import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import func, inspect, select, text
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, get_db, require_admin
from app.core.config import Settings
from app.core.security import create_access_token, decode_access_token, verify_password
from app.models.user import User, UserRole

pytestmark = pytest.mark.integration

PASSWORD = "CorrectHorseBatteryStaple1"
REGISTER_PAYLOAD = {
    "email": "Alice@Example.com",
    "password": PASSWORD,
    "full_name": "Alice Example",
}


def _register(client: TestClient, payload: dict[str, str] | None = None):
    return client.post("/api/auth/register", json=payload or REGISTER_PAYLOAD)


def _login(client: TestClient, email: str = "alice@example.com"):
    return client.post("/api/auth/login", json={"email": email, "password": PASSWORD})


@pytest.fixture
def dependency_client(
    auth_settings: Settings,
    db_session: Session,
) -> Iterator[TestClient]:
    app = FastAPI()
    app.state.settings = auth_settings

    def override_get_db() -> Iterator[Session]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db

    @app.get("/test/me")
    def current_user_route(
        user: Annotated[User, Depends(get_current_user)],
    ) -> dict[str, str]:
        return {"email": user.email, "role": user.role.value}

    @app.get("/test/admin")
    def admin_route(user: Annotated[User, Depends(require_admin)]) -> dict[str, str]:
        return {"email": user.email}

    with TestClient(app) as client:
        yield client


def test_users_migration_creates_expected_schema(postgres_engine) -> None:
    inspector = inspect(postgres_engine)
    columns = {column["name"] for column in inspector.get_columns("users")}

    assert {"id", "email", "password_hash", "full_name", "role", "created_at"} <= columns
    with postgres_engine.connect() as connection:
        revision = connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    assert revision


def test_register_creates_user_with_hashed_password(
    auth_client: TestClient,
    db_session: Session,
) -> None:
    response = _register(auth_client)

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "alice@example.com"
    assert body["full_name"] == "Alice Example"
    assert body["role"] == "USER"
    assert body["id"] > 0
    assert body["created_at"]
    assert "password" not in body
    assert "password_hash" not in body

    user = db_session.scalar(select(User).where(User.email == "alice@example.com"))
    assert user is not None
    assert user.password_hash != PASSWORD
    assert verify_password(PASSWORD, user.password_hash) is True


def test_register_rejects_duplicate_email_case_insensitively(
    auth_client: TestClient,
    db_session: Session,
) -> None:
    assert _register(auth_client).status_code == 201

    duplicate_payload = {
        "email": "ALICE@EXAMPLE.COM",
        "password": PASSWORD,
        "full_name": "Another Alice",
    }
    response = _register(auth_client, duplicate_payload)

    assert response.status_code == 409
    assert response.json() == {"detail": "An account with this email already exists"}
    user_count = db_session.scalar(select(func.count()).select_from(User))
    assert user_count == 1


@pytest.mark.parametrize(
    "payload",
    [
        {"email": "invalid-email", "password": PASSWORD, "full_name": "Alice"},
        {"email": "alice@example.com", "password": "short", "full_name": "Alice"},
        {"email": "alice@example.com", "password": PASSWORD, "full_name": ""},
        {
            "email": "escalate@example.com",
            "password": PASSWORD,
            "full_name": "Escalation Attempt",
            "role": "ADMIN",
        },
    ],
)
def test_register_rejects_invalid_payload(
    auth_client: TestClient,
    db_session: Session,
    payload: dict[str, str],
) -> None:
    response = _register(auth_client, payload)

    assert response.status_code == 422
    user_count = db_session.scalar(select(func.count()).select_from(User))
    assert user_count == 0


def test_login_returns_access_token_for_valid_credentials(
    auth_client: TestClient,
    test_jwt_secret: str,
) -> None:
    registered = _register(auth_client).json()

    response = _login(auth_client, email="ALICE@EXAMPLE.COM")

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 1800
    assert body["access_token"]
    assert decode_access_token(body["access_token"], secret=test_jwt_secret) == registered["id"]

    payload = jwt.decode(body["access_token"], options={"verify_signature": False})
    assert "role" not in payload


@pytest.mark.parametrize(
    ("email", "password"),
    [
        ("alice@example.com", "WrongPassword123"),
        ("missing@example.com", PASSWORD),
    ],
)
def test_login_rejects_invalid_credentials_with_safe_error(
    auth_client: TestClient,
    email: str,
    password: str,
) -> None:
    assert _register(auth_client).status_code == 201

    response = auth_client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid email or password"}


def test_protected_route_loads_current_user_from_database(
    auth_client: TestClient,
    dependency_client: TestClient,
) -> None:
    registered = _register(auth_client).json()
    token = _login(auth_client).json()["access_token"]

    response = dependency_client.get(
        "/test/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json() == {"email": registered["email"], "role": "USER"}


def test_protected_route_rejects_missing_invalid_and_expired_tokens(
    dependency_client: TestClient,
    test_jwt_secret: str,
) -> None:
    assert dependency_client.get("/test/me").status_code == 401
    assert (
        dependency_client.get(
            "/test/me",
            headers={"Authorization": "Bearer not-a-token"},
        ).status_code
        == 401
    )

    expired = create_access_token(
        1,
        secret=test_jwt_secret,
        expires_delta=timedelta(seconds=-1),
    )
    response = dependency_client.get(
        "/test/me",
        headers={"Authorization": f"Bearer {expired}"},
    )
    assert response.status_code == 401


def test_protected_route_rejects_token_for_missing_user(
    dependency_client: TestClient,
    test_jwt_secret: str,
) -> None:
    token = create_access_token(999999, secret=test_jwt_secret)

    response = dependency_client.get(
        "/test/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401


def test_admin_dependency_rejects_user_and_reloads_role_from_database(
    auth_client: TestClient,
    dependency_client: TestClient,
    db_session: Session,
) -> None:
    registered = _register(auth_client).json()
    token = _login(auth_client).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    assert dependency_client.get("/test/admin", headers=headers).status_code == 403

    user = db_session.get(User, registered["id"])
    assert user is not None
    user.role = UserRole.ADMIN
    db_session.commit()

    response = dependency_client.get("/test/admin", headers=headers)

    assert response.status_code == 200
    assert response.json() == {"email": registered["email"]}
