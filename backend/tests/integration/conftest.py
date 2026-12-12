import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from dotenv import dotenv_values
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.api.dependencies import get_db
from app.core.config import Settings
from app.db.engine import create_database_engine
from app.main import create_app

BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BACKEND_DIR / ".env"
TEST_JWT_SECRET = "integration-test-jwt-secret-0123456789abcdef"


def _load_test_database_url() -> str | None:
    url = os.getenv("TEST_DATABASE_URL")
    if url:
        return url
    if ENV_FILE.exists():
        return dotenv_values(ENV_FILE).get("TEST_DATABASE_URL")
    return None


@pytest.fixture(scope="session")
def postgres_url() -> str:
    url = _load_test_database_url()
    if not url:
        pytest.skip(
            "TEST_DATABASE_URL is not set; skipping tests that require a running PostgreSQL "
            "instance"
        )
    return url


@pytest.fixture(scope="session")
def migrated_database(postgres_url: str) -> None:
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    config.set_main_option("sqlalchemy.url", postgres_url)
    command.upgrade(config, "head")


@pytest.fixture(scope="session")
def postgres_engine(postgres_url: str, migrated_database: None) -> Engine:
    engine = create_database_engine(postgres_url)
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception as exc:
        engine.dispose()
        pytest.fail(
            "PostgreSQL integration tests could not connect: "
            f"{type(exc).__name__}. Check TEST_DATABASE_URL and that the server is running."
        )
    yield engine
    engine.dispose()


@pytest.fixture
def db_session(postgres_engine: Engine) -> Iterator[Session]:
    connection = postgres_engine.connect()
    transaction = connection.begin()
    session_factory = sessionmaker(
        bind=connection,
        expire_on_commit=False,
        join_transaction_mode="create_savepoint",
    )
    session = session_factory()
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


@pytest.fixture(scope="session")
def test_jwt_secret() -> str:
    return TEST_JWT_SECRET


@pytest.fixture
def auth_settings(postgres_url: str, test_jwt_secret: str) -> Settings:
    return Settings(
        app_env="test",
        database_url=postgres_url,
        jwt_secret_key=test_jwt_secret,
        _env_file=None,
    )


@pytest.fixture
def auth_client(auth_settings: Settings, db_session: Session) -> Iterator[TestClient]:
    app = create_app(auth_settings)

    def override_get_db() -> Iterator[Session]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client
