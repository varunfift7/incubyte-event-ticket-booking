import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine
from sqlalchemy.exc import SQLAlchemyError

from app.api.dependencies import get_engine
from app.core.config import Settings
from app.db.engine import check_database_connection
from app.main import create_app


def _unreachable_engine() -> Engine:
    return create_engine(
        "postgresql+psycopg://unused:unused@127.0.0.1:1/unused",
        connect_args={"connect_timeout": 1},
    )


def test_check_database_connection_raises_when_database_is_unreachable() -> None:
    engine = _unreachable_engine()
    try:
        with pytest.raises(SQLAlchemyError):
            check_database_connection(engine)
    finally:
        engine.dispose()


def test_database_health_returns_503_when_database_is_unreachable() -> None:
    settings = Settings(
        app_env="test",
        database_url="postgresql+psycopg://unused:unused@127.0.0.1:1/unused",
        jwt_secret_key="unit-test-jwt-secret-0123456789abcdef",
        _env_file=None,
    )
    app = create_app(settings)
    engine = _unreachable_engine()
    app.dependency_overrides[get_engine] = lambda: engine

    try:
        with TestClient(app) as client:
            response = client.get("/health/db")
    finally:
        engine.dispose()

    assert response.status_code == 503
    assert response.json() == {"detail": "Database connection failed"}
    assert "unused" not in response.text
