from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, get_db
from app.models.booking import Booking
from app.models.user import User
from app.schemas.booking import BookingResponse
from app.services import bookings as booking_service

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


def _booking_not_found_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Booking not found",
    )


@router.get(
    "/me",
    response_model=list[BookingResponse],
    summary="List the current user's bookings",
    responses={401: {"description": "Authentication required"}},
)
def list_my_bookings(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> list[Booking]:
    """Return the authenticated user's booking history, newest first."""
    return booking_service.list_user_bookings(db, current_user.id)


@router.post(
    "/{booking_id}/cancel",
    response_model=BookingResponse,
    summary="Cancel one of the current user's bookings",
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Booking belongs to another user"},
        404: {"description": "Booking not found"},
        409: {"description": "Booking already cancelled or event already started"},
    },
)
def cancel_booking(
    booking_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> Booking:
    """Cancel an owned booking before the event starts, restoring seats exactly once."""
    try:
        return booking_service.cancel_booking(
            db,
            user_id=current_user.id,
            booking_id=booking_id,
        )
    except booking_service.BookingNotFoundError as exc:
        raise _booking_not_found_error() from exc
    except booking_service.BookingOwnershipError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only cancel your own bookings",
        ) from exc
    except booking_service.BookingAlreadyCancelledError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Booking is already cancelled",
        ) from exc
    except booking_service.EventStartedError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event has already started",
        ) from exc
    except booking_service.EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        ) from exc
    except booking_service.SeatLimitExceededError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Seat count exceeds supported maximum",
        ) from exc
