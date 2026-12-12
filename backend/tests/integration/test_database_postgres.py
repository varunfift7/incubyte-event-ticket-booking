import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.core.config import Settings
from app.db.engine import check_database_connection
from app.main import create_app

pytestmark = pytest.mark.integration


def test_check_database_connection_succeeds_against_postgres(postgres_engine: Engine) -> None:
    check_database_connection(postgres_engine)


def test_database_health_endpoint_reports_ok(postgres_url: str, postgres_engine: Engine) -> None:
    settings = Settings(
        app_env="test",
        database_url=postgres_url,
        jwt_secret_key="integration-test-jwt-secret-0123456789abcdef",
        _env_file=None,
    )

    with TestClient(create_app(settings)) as client:
        response = client.get("/health/db")

    assert response.status_code == 200
    assert response.json() == {"database": "ok"}
