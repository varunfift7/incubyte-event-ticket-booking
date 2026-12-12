import pytest

from app.core.config import ConfigurationError, Settings, load_settings
from app.main import create_app

VALID_URL = "postgresql+psycopg://app_user:app_password@localhost:5432/event_booking"
VALID_JWT_SECRET = "config-test-jwt-secret-0123456789abcdef"


def test_settings_reads_configuration_from_environment(monkeypatch, tmp_path) -> None:
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("DATABASE_URL", VALID_URL)
    monkeypatch.setenv("JWT_SECRET_KEY", VALID_JWT_SECRET)

    settings = Settings()

    assert settings.database_url == VALID_URL
    assert settings.app_env == "development"
    assert settings.jwt_secret_key.get_secret_value() == VALID_JWT_SECRET
    assert VALID_JWT_SECRET not in repr(settings)


@pytest.mark.parametrize(
    "database_url",
    [
        "sqlite:///event_booking.db",
        "postgresql://app_user:app_password@localhost:5432/event_booking",
        "postgresql+psycopg://",
        "not-a-url",
    ],
)
def test_load_settings_rejects_invalid_database_url(
    monkeypatch, tmp_path, database_url: str
) -> None:
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("DATABASE_URL", database_url)
    monkeypatch.setenv("JWT_SECRET_KEY", VALID_JWT_SECRET)

    with pytest.raises(ConfigurationError) as exc_info:
        load_settings()

    message = str(exc_info.value)
    assert "DATABASE_URL" in message
    assert "postgresql+psycopg" in message


def test_load_settings_reports_missing_database_url(monkeypatch, tmp_path) -> None:
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("JWT_SECRET_KEY", VALID_JWT_SECRET)

    with pytest.raises(ConfigurationError) as exc_info:
        load_settings()

    assert "DATABASE_URL" in str(exc_info.value)


def test_load_settings_reports_missing_jwt_secret(monkeypatch, tmp_path) -> None:
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("DATABASE_URL", VALID_URL)
    monkeypatch.delenv("JWT_SECRET_KEY", raising=False)

    with pytest.raises(ConfigurationError) as exc_info:
        load_settings()

    assert "JWT_SECRET_KEY" in str(exc_info.value)


def test_load_settings_rejects_short_jwt_secret_without_exposing_it(monkeypatch, tmp_path) -> None:
    short_secret = "too-short"
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("DATABASE_URL", VALID_URL)
    monkeypatch.setenv("JWT_SECRET_KEY", short_secret)

    with pytest.raises(ConfigurationError) as exc_info:
        load_settings()

    message = str(exc_info.value)
    assert "JWT_SECRET_KEY" in message
    assert short_secret not in message


def test_configuration_error_does_not_expose_secret_values(monkeypatch, tmp_path) -> None:
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("DATABASE_URL", "sqlite:///super-secret-password")
    monkeypatch.setenv("JWT_SECRET_KEY", VALID_JWT_SECRET)

    with pytest.raises(ConfigurationError) as exc_info:
        load_settings()

    assert "super-secret-password" not in str(exc_info.value)


def test_create_app_fails_clearly_when_configuration_is_missing(monkeypatch, tmp_path) -> None:
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("JWT_SECRET_KEY", raising=False)

    with pytest.raises(ConfigurationError) as exc_info:
        create_app()

    assert "DATABASE_URL" in str(exc_info.value)
