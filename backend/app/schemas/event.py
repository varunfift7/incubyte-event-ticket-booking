from datetime import UTC, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.limits import MAX_AVAILABLE_SEATS


def _strip_required(value: str, field_name: str) -> str:
    stripped = value.strip()
    if not stripped:
        raise ValueError(f"{field_name} must not be blank")
    return stripped


def _normalize_code(value: str) -> str:
    return _strip_required(value, "code").upper()


def _require_future(value: datetime) -> datetime:
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("starts_at must include a timezone")
    normalized = value.astimezone(UTC)
    if normalized <= datetime.now(UTC):
        raise ValueError("starts_at must be in the future")
    return normalized


class EventCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=255)
    venue: str = Field(min_length=1, max_length=255)
    category: str = Field(min_length=1, max_length=100)
    starts_at: datetime
    ticket_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    available_seats: int = Field(ge=0, le=MAX_AVAILABLE_SEATS)

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return _normalize_code(value)

    @field_validator("name", "venue", "category")
    @classmethod
    def normalize_text(cls, value: str, info) -> str:
        return _strip_required(value, info.field_name)

    @field_validator("starts_at")
    @classmethod
    def validate_start(cls, value: datetime) -> datetime:
        return _require_future(value)


class EventUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str | None = Field(default=None, min_length=1, max_length=50)
    name: str | None = Field(default=None, min_length=1, max_length=255)
    venue: str | None = Field(default=None, min_length=1, max_length=255)
    category: str | None = Field(default=None, min_length=1, max_length=100)
    starts_at: datetime | None = None
    ticket_price: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    available_seats: int | None = Field(default=None, ge=0, le=MAX_AVAILABLE_SEATS)

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("code must not be null")
        return _normalize_code(value)

    @field_validator("name", "venue", "category")
    @classmethod
    def normalize_text(cls, value: str | None, info) -> str:
        if value is None:
            raise ValueError(f"{info.field_name} must not be null")
        return _strip_required(value, info.field_name)

    @field_validator("starts_at")
    @classmethod
    def validate_start(cls, value: datetime | None) -> datetime:
        if value is None:
            raise ValueError("starts_at must not be null")
        return _require_future(value)

    @field_validator("ticket_price")
    @classmethod
    def validate_price(cls, value: Decimal | None) -> Decimal:
        if value is None:
            raise ValueError("ticket_price must not be null")
        return value

    @field_validator("available_seats")
    @classmethod
    def validate_seats(cls, value: int | None) -> int:
        if value is None:
            raise ValueError("available_seats must not be null")
        return value

    @model_validator(mode="after")
    def require_at_least_one_field(self) -> "EventUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        return self


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: Decimal
    available_seats: int
    created_at: datetime
    updated_at: datetime


class AdminEventResponse(EventResponse):
    confirmed_bookings_count: int
    total_bookings_count: int
    tickets_sold: int
    revenue: Decimal
