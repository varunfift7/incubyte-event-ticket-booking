from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, get_db, require_admin
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User
from app.schemas.booking import AddSeatsRequest, BookingCreate, BookingResponse
from app.schemas.event import AdminEventResponse, EventCreate, EventResponse, EventUpdate
from app.services import bookings as booking_service
from app.services import events as event_service

router = APIRouter(prefix="/api/events", tags=["events"])

MAX_PAGE_SIZE = 100


def _duplicate_code_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="An event with this code already exists",
    )


def _event_not_found_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Event not found",
    )


def _invalid_filter_range(message: str) -> HTTPException:
    return HTTPException(
        status_code=422,
        detail=message,
    )


def _validate_filter_ranges(
    *,
    date_from: datetime | None,
    date_to: datetime | None,
    min_price: Decimal | None,
    max_price: Decimal | None,
) -> None:
    if date_from is not None and date_to is not None and date_from > date_to:
        raise _invalid_filter_range("date_from must not be after date_to")
    if min_price is not None and max_price is not None and min_price > max_price:
        raise _invalid_filter_range("min_price must not be greater than max_price")


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None or value.utcoffset() is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an event",
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Admin access required"},
        409: {"description": "Event code already exists"},
    },
)
def create_event(
    payload: EventCreate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
) -> Event:
    """Create an event. Admin access is required."""
    try:
        return event_service.create_event(
            db,
            code=payload.code,
            name=payload.name,
            venue=payload.venue,
            category=payload.category,
            starts_at=payload.starts_at,
            ticket_price=payload.ticket_price,
            available_seats=payload.available_seats,
        )
    except event_service.DuplicateEventCodeError as exc:
        raise _duplicate_code_error() from exc


@router.get(
    "",
    response_model=list[EventResponse],
    summary="List upcoming events",
)
def list_events(
    db: Annotated[Session, Depends(get_db)],
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[Event]:
    """Return upcoming events ordered by start time. Public access."""
    return event_service.list_upcoming_events(db, limit=limit, offset=offset)


@router.get(
    "/search",
    response_model=list[EventResponse],
    summary="Search upcoming events",
)
def search_events(
    db: Annotated[Session, Depends(get_db)],
    q: Annotated[str | None, Query(max_length=100)] = None,
    category: Annotated[str | None, Query(max_length=100)] = None,
    venue: Annotated[str | None, Query(max_length=255)] = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    min_price: Annotated[Decimal | None, Query(ge=0)] = None,
    max_price: Annotated[Decimal | None, Query(ge=0)] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[Event]:
    """Search upcoming events by text, category, venue, date, and price. Public access."""
    date_from = _as_utc(date_from)
    date_to = _as_utc(date_to)
    _validate_filter_ranges(
        date_from=date_from,
        date_to=date_to,
        min_price=min_price,
        max_price=max_price,
    )
    return event_service.search_events(
        db,
        query=q,
        category=category,
        venue=venue,
        date_from=date_from,
        date_to=date_to,
        min_price=min_price,
        max_price=max_price,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/admin",
    response_model=list[AdminEventResponse],
    summary="List events with booking metrics for administrators",
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Admin access required"},
    },
)
def list_admin_events(
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
    q: Annotated[str | None, Query(max_length=100)] = None,
    status_filter: Annotated[
        Literal["all", "upcoming", "past"],
        Query(alias="status"),
    ] = "all",
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict[str, object]]:
    """Return events and booking totals for the admin dashboard. Admin access is required."""
    return event_service.list_admin_events(
        db,
        query=q,
        status=status_filter,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/{event_id}",
    response_model=EventResponse,
    summary="Get one event",
    responses={404: {"description": "Event not found"}},
)
def get_event(
    event_id: int,
    db: Annotated[Session, Depends(get_db)],
) -> Event:
    """Return a single event by id. Public access."""
    try:
        return event_service.get_event(db, event_id)
    except event_service.EventNotFoundError as exc:
        raise _event_not_found_error() from exc


@router.post(
    "/{event_id}/add-seats",
    response_model=EventResponse,
    summary="Add seats to an event",
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Admin access required"},
        404: {"description": "Event not found"},
        409: {"description": "Seat count exceeds supported maximum"},
    },
)
def add_seats(
    event_id: int,
    payload: AddSeatsRequest,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
) -> Event:
    """Increase an event's available seats. Admin access is required."""
    try:
        return event_service.add_seats(db, event_id, payload.seats)
    except event_service.EventNotFoundError as exc:
        raise _event_not_found_error() from exc
    except event_service.SeatLimitExceededError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Seat count exceeds supported maximum",
        ) from exc


@router.post(
    "/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Book tickets for an event",
    responses={
        401: {"description": "Authentication required"},
        404: {"description": "Event not found"},
        409: {"description": "Event already started or not enough seats"},
    },
)
def book_event(
    event_id: int,
    payload: BookingCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> Booking:
    """Book tickets for the authenticated user with an atomic seat reservation."""
    try:
        return booking_service.book_tickets(
            db,
            user_id=current_user.id,
            event_id=event_id,
            tickets=payload.tickets,
        )
    except event_service.EventNotFoundError as exc:
        raise _event_not_found_error() from exc
    except booking_service.EventStartedError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event has already started",
        ) from exc
    except booking_service.InsufficientSeatsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Not enough seats available",
        ) from exc


@router.put(
    "/{event_id}",
    response_model=EventResponse,
    summary="Update an event",
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Admin access required"},
        404: {"description": "Event not found"},
        409: {"description": "Event code already exists"},
    },
)
def update_event(
    event_id: int,
    payload: EventUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
) -> Event:
    """Partially update an event. Admin access is required."""
    try:
        return event_service.update_event(
            db,
            event_id,
            **payload.model_dump(exclude_unset=True),
        )
    except event_service.DuplicateEventCodeError as exc:
        raise _duplicate_code_error() from exc
    except event_service.EventNotFoundError as exc:
        raise _event_not_found_error() from exc


@router.delete(
    "/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    summary="Delete an event",
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Admin access required"},
        404: {"description": "Event not found"},
        409: {"description": "Event has booking history"},
    },
)
def delete_event(
    event_id: int,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
) -> Response:
    """Delete an event. Admin access is required."""
    try:
        event_service.delete_event(db, event_id)
    except event_service.EventNotFoundError as exc:
        raise _event_not_found_error() from exc
    except event_service.EventHasBookingsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event has bookings and cannot be deleted",
        ) from exc

    return Response(status_code=status.HTTP_204_NO_CONTENT)
