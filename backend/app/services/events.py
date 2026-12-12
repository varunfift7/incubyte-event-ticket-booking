from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import Select, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.event import Event


class EventNotFoundError(Exception):
    """Raised when an event referenced by an operation does not exist."""


class DuplicateEventCodeError(Exception):
    """Raised when an event code is already in use."""


def normalize_event_code(code: str) -> str:
    """Normalize a supplied event code for case-insensitive uniqueness."""
    normalized = code.strip().upper()
    if not normalized:
        raise ValueError("Event code must not be blank")
    return normalized


def _escape_like(value: str) -> str:
    """Escape SQL LIKE wildcards so search text is matched literally."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _upcoming_events_statement(now: datetime) -> Select[tuple[Event]]:
    return select(Event).where(Event.starts_at > now)


def list_upcoming_events(
    db: Session,
    *,
    now: datetime | None = None,
) -> list[Event]:
    """Return future events ordered by start time with a stable tie-breaker."""
    current_time = now or datetime.now(UTC)
    statement = _upcoming_events_statement(current_time).order_by(
        Event.starts_at.asc(),
        Event.id.asc(),
    )
    return list(db.scalars(statement).all())


def search_events(
    db: Session,
    *,
    query: str | None = None,
    category: str | None = None,
    venue: str | None = None,
    now: datetime | None = None,
) -> list[Event]:
    """Search upcoming events by text and optional category/venue filters."""
    current_time = now or datetime.now(UTC)
    statement = _upcoming_events_statement(current_time)

    text = query.strip() if query else ""
    if text:
        pattern = f"%{_escape_like(text)}%"
        statement = statement.where(
            or_(
                Event.code.ilike(pattern, escape="\\"),
                Event.name.ilike(pattern, escape="\\"),
                Event.venue.ilike(pattern, escape="\\"),
                Event.category.ilike(pattern, escape="\\"),
            )
        )

    category_text = category.strip() if category else ""
    if category_text:
        statement = statement.where(Event.category.ilike(_escape_like(category_text), escape="\\"))

    venue_text = venue.strip() if venue else ""
    if venue_text:
        statement = statement.where(Event.venue.ilike(_escape_like(venue_text), escape="\\"))

    statement = statement.order_by(Event.starts_at.asc(), Event.id.asc())
    return list(db.scalars(statement).all())


def create_event(
    db: Session,
    *,
    code: str,
    name: str,
    venue: str,
    category: str,
    starts_at: datetime,
    ticket_price: Decimal,
    available_seats: int,
) -> Event:
    """Create an event with a normalized unique code."""
    normalized_code = normalize_event_code(code)
    existing = db.scalar(select(Event).where(Event.code == normalized_code))
    if existing is not None:
        raise DuplicateEventCodeError

    event = Event(
        code=normalized_code,
        name=name.strip(),
        venue=venue.strip(),
        category=category.strip(),
        starts_at=starts_at,
        ticket_price=ticket_price,
        available_seats=available_seats,
    )
    db.add(event)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise DuplicateEventCodeError from exc

    db.refresh(event)
    return event


def update_event(db: Session, event_id: int, **changes: object) -> Event:
    """Apply a partial update to an existing event."""
    event = db.get(Event, event_id)
    if event is None:
        raise EventNotFoundError

    if "code" in changes:
        normalized_code = normalize_event_code(str(changes["code"]))
        existing = db.scalar(
            select(Event).where(
                Event.code == normalized_code,
                Event.id != event_id,
            )
        )
        if existing is not None:
            raise DuplicateEventCodeError
        changes["code"] = normalized_code

    for field in ("name", "venue", "category"):
        if field in changes:
            changes[field] = str(changes[field]).strip()

    for field, value in changes.items():
        setattr(event, field, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if "code" in changes:
            raise DuplicateEventCodeError from exc
        raise

    db.refresh(event)
    return event


def delete_event(db: Session, event_id: int) -> None:
    """Delete an event.

    BR-16 will add a booking-history check here once the bookings table exists.
    """
    event = db.get(Event, event_id)
    if event is None:
        raise EventNotFoundError

    db.delete(event)
    db.commit()
