from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.limits import MAX_AVAILABLE_SEATS
from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.services.events import EventNotFoundError, SeatLimitExceededError


class EventStartedError(Exception):
    """Raised when a booking or cancellation targets an event that has started."""


class InsufficientSeatsError(Exception):
    """Raised when an event cannot satisfy the requested ticket count."""


class BookingNotFoundError(Exception):
    """Raised when a booking does not exist."""


class BookingOwnershipError(Exception):
    """Raised when a user attempts to cancel another user's booking."""


class BookingAlreadyCancelledError(Exception):
    """Raised when a cancellation is attempted on a cancelled booking."""


def book_tickets(
    db: Session,
    *,
    user_id: int,
    event_id: int,
    tickets: int,
    now: datetime | None = None,
) -> Booking:
    """Book tickets under a row lock and snapshot the current event price."""
    if tickets < 1:
        raise ValueError("tickets must be at least 1")

    current_time = now or datetime.now(UTC)
    event = db.scalar(select(Event).where(Event.id == event_id).with_for_update())
    if event is None:
        raise EventNotFoundError
    if event.starts_at <= current_time:
        raise EventStartedError
    if event.available_seats < tickets:
        raise InsufficientSeatsError

    unit_price = event.ticket_price
    total_price = (unit_price * tickets).quantize(Decimal("0.01"))
    event.available_seats -= tickets
    booking = Booking(
        user_id=user_id,
        event_id=event.id,
        ticket_count=tickets,
        unit_price=unit_price,
        total_price=total_price,
        status=BookingStatus.CONFIRMED,
        booked_at=current_time,
    )
    db.add(booking)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise InsufficientSeatsError from exc

    db.refresh(booking)
    return booking


def list_user_bookings(db: Session, user_id: int) -> list[Booking]:
    """Return only the authenticated user's booking history."""
    statement = (
        select(Booking)
        .where(Booking.user_id == user_id)
        .options(selectinload(Booking.event))
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    )
    return list(db.scalars(statement).all())


def cancel_booking(
    db: Session,
    *,
    user_id: int,
    booking_id: int,
    now: datetime | None = None,
) -> Booking:
    """Cancel an owned, confirmed, not-yet-started booking and restore seats once."""
    current_time = now or datetime.now(UTC)
    booking = db.scalar(select(Booking).where(Booking.id == booking_id).with_for_update())
    if booking is None:
        raise BookingNotFoundError
    if booking.user_id != user_id:
        raise BookingOwnershipError
    if booking.status == BookingStatus.CANCELLED:
        raise BookingAlreadyCancelledError

    event = db.scalar(select(Event).where(Event.id == booking.event_id).with_for_update())
    if event is None:
        raise EventNotFoundError
    if event.starts_at <= current_time:
        raise EventStartedError
    if event.available_seats > MAX_AVAILABLE_SEATS - booking.ticket_count:
        raise SeatLimitExceededError

    event.available_seats += booking.ticket_count
    booking.status = BookingStatus.CANCELLED
    booking.cancelled_at = current_time
    db.commit()
    db.refresh(booking)
    return booking
