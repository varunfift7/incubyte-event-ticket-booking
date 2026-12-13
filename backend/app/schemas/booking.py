from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.core.limits import MAX_TICKETS_PER_BOOKING
from app.models.booking import BookingStatus
from app.schemas.event import EventResponse


class BookingCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tickets: int = Field(
        ge=1,
        le=MAX_TICKETS_PER_BOOKING,
        strict=True,
    )


class AddSeatsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    seats: int = Field(
        ge=1,
        le=MAX_TICKETS_PER_BOOKING,
        strict=True,
    )


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    ticket_count: int
    unit_price: Decimal
    total_price: Decimal
    status: BookingStatus
    booked_at: datetime
    cancelled_at: datetime | None
    event: EventResponse
