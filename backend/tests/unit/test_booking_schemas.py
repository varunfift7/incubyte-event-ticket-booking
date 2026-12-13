import pytest
from pydantic import ValidationError

from app.schemas.booking import AddSeatsRequest, BookingCreate


@pytest.mark.parametrize("tickets", [1, 2, 999])
def test_booking_create_accepts_positive_integer_tickets(tickets: int) -> None:
    assert BookingCreate(tickets=tickets).tickets == tickets


@pytest.mark.parametrize("tickets", [0, -1, 1.5, "2", True, None, 1_000_001])
def test_booking_create_rejects_invalid_ticket_counts(tickets: object) -> None:
    with pytest.raises(ValidationError):
        BookingCreate(tickets=tickets)


def test_booking_create_requires_tickets() -> None:
    with pytest.raises(ValidationError):
        BookingCreate()


@pytest.mark.parametrize("seats", [1, 10, 500])
def test_add_seats_accepts_positive_integers(seats: int) -> None:
    assert AddSeatsRequest(seats=seats).seats == seats


@pytest.mark.parametrize("seats", [0, -1, 1.5, "3", True, None, 1_000_001])
def test_add_seats_rejects_invalid_counts(seats: object) -> None:
    with pytest.raises(ValidationError):
        AddSeatsRequest(seats=seats)
