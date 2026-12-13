from typing import Literal

from pydantic import Field, SecretStr, ValidationError, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

INVALID_DATABASE_URL_MESSAGE = (
    "DATABASE_URL must be a PostgreSQL URL using the Psycopg 3 driver, "
    "for example postgresql+psycopg://user:password@localhost:5432/event_booking"
)
MINIMUM_JWT_SECRET_LENGTH = 32


class ConfigurationError(RuntimeError):
    """Raised when required application configuration is missing or invalid."""


class DatabaseSettings(BaseSettings):
    """Database-only settings used by migrations and database tooling."""

    database_url: str

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    @field_validator("database_url")
    @classmethod
    def validate_database_url(cls, value: str) -> str:
        try:
            url = make_url(value)
        except ArgumentError as exc:
            raise ValueError(INVALID_DATABASE_URL_MESSAGE) from exc

        if url.drivername != "postgresql+psycopg" or not url.host or not url.database:
            raise ValueError(INVALID_DATABASE_URL_MESSAGE)

        return value


class Settings(DatabaseSettings):
    """Application settings loaded from environment variables and an optional .env file."""

    app_name: str = "Event Ticket Booking API"
    app_version: str = "0.1.0"
    app_env: Literal["development", "test", "production"] = "development"
    jwt_secret_key: SecretStr
    jwt_algorithm: Literal["HS256"] = "HS256"
    access_token_expire_minutes: int = Field(default=30, ge=1, le=1440)
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @field_validator("jwt_secret_key")
    @classmethod
    def validate_jwt_secret_key(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value()) < MINIMUM_JWT_SECRET_LENGTH:
            raise ValueError(
                f"JWT_SECRET_KEY must be at least {MINIMUM_JWT_SECRET_LENGTH} characters"
            )
        return value


def load_settings() -> Settings:
    """Load settings, raising a safe error that never includes credential values."""
    try:
        return Settings()
    except ValidationError as exc:
        invalid_fields = sorted(
            {str(error["loc"][0]).upper() for error in exc.errors() if error.get("loc")}
        )
        field_list = ", ".join(invalid_fields) if invalid_fields else "unknown fields"
        raise ConfigurationError(
            f"Invalid or missing application configuration: {field_list}. "
            "Check backend/.env against backend/.env.example. "
            "DATABASE_URL must be a PostgreSQL URL using the Psycopg 3 driver, for example "
            "postgresql+psycopg://user:password@localhost:5432/event_booking. "
            f"JWT_SECRET_KEY must be at least {MINIMUM_JWT_SECRET_LENGTH} characters."
        ) from None
