from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.schemas.event import EventCreate, EventUpdate

FUTURE = datetime.now(UTC) + timedelta(days=7)
PAST = datetime.now(UTC) - timedelta(days=1)


def _payload(**overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "code": " evt-1 ",
        "name": "  Summer Music Night  ",
        "venue": "  City Hall  ",
        "category": "  Music  ",
        "starts_at": FUTURE,
        "ticket_price": "150.00",
        "available_seats": 100,
    }
    payload.update(overrides)
    return payload


def test_event_create_normalizes_code_and_text_fields() -> None:
    event = EventCreate(**_payload())

    assert event.code == "EVT-1"
    assert event.name == "Summer Music Night"
    assert event.venue == "City Hall"
    assert event.category == "Music"
    assert event.ticket_price == Decimal("150.00")
    assert event.available_seats == 100


def test_event_create_accepts_zero_price_and_zero_seats() -> None:
    event = EventCreate(**_payload(ticket_price="0", available_seats=0))

    assert event.ticket_price == Decimal("0")
    assert event.available_seats == 0


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("code", "   "),
        ("name", ""),
        ("venue", "   "),
        ("category", ""),
        ("ticket_price", "-0.01"),
        ("ticket_price", "1.999"),
        ("available_seats", -1),
        ("available_seats", 1.5),
        ("available_seats", 2_147_483_648),
    ],
)
def test_event_create_rejects_invalid_fields(field: str, value: object) -> None:
    with pytest.raises(ValidationError):
        EventCreate(**_payload(**{field: value}))


@pytest.mark.parametrize(
    "starts_at",
    [
        datetime(2030, 1, 1, 12, 0, 0),
        PAST,
    ],
)
def test_event_create_rejects_naive_or_past_start(starts_at: datetime) -> None:
    with pytest.raises(ValidationError):
        EventCreate(**_payload(starts_at=starts_at))


def test_event_update_allows_partial_fields() -> None:
    update = EventUpdate(name="  New Name  ")

    assert update.name == "New Name"
    assert update.code is None
    assert update.ticket_price is None
    assert update.model_fields_set == {"name"}


def test_event_update_rejects_empty_payload() -> None:
    with pytest.raises(ValidationError):
        EventUpdate()


def test_event_update_rejects_explicit_null() -> None:
    with pytest.raises(ValidationError):
        EventUpdate(name=None)


def test_event_update_rejects_invalid_values() -> None:
    with pytest.raises(ValidationError):
        EventUpdate(ticket_price="-1")

    with pytest.raises(ValidationError):
        EventUpdate(available_seats=-1)

    with pytest.raises(ValidationError):
        EventUpdate(starts_at=PAST)
