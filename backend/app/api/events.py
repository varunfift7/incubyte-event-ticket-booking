from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, require_admin
from app.models.event import Event
from app.models.user import User
from app.schemas.event import EventCreate, EventResponse, EventUpdate
from app.services import events as event_service

router = APIRouter(prefix="/api/events", tags=["events"])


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
) -> list[Event]:
    """Return upcoming events ordered by start time. Public access."""
    return event_service.list_upcoming_events(db)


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
) -> list[Event]:
    """Search upcoming events by name, venue, category, or code. Public access."""
    return event_service.search_events(
        db,
        query=q,
        category=category,
        venue=venue,
    )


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

    return Response(status_code=status.HTTP_204_NO_CONTENT)
