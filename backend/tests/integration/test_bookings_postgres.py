import threading
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, inspect, select, text
from sqlalchemy.orm import Session

from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.models.user import User, UserRole
from app.services.auth import create_admin_user
from app.services.bookings import InsufficientSeatsError, book_tickets

pytestmark = pytest.mark.integration

ADMIN_EMAIL = "booking-admin@example.com"
ADMIN_PASSWORD = "AdminCorrectHorseBatteryStaple1"
CUSTOMER_EMAIL = "booking-customer@example.com"
CUSTOMER_PASSWORD = "CustomerCorrectHorseBatteryStaple1"
OTHER_EMAIL = "booking-other@example.com"
OTHER_PASSWORD = "OtherCorrectHorseBatteryStaple1"
MAX_SEATS = 2_147_483_647


def _event_payload(**overrides: object) -> dict[str, object]:
    starts_at = datetime.now(UTC) + timedelta(days=7)
    payload: dict[str, object] = {
        "code": f"BOOK-{uuid4().hex[:8].upper()}",
        "name": "Booking Event",
        "venue": "Grand Hall",
        "category": "Music",
        "starts_at": starts_at.isoformat(),
        "ticket_price": "150.00",
        "available_seats": 10,
    }
    payload.update(overrides)
    return payload


def _create_event(
    client: TestClient,
    headers: dict[str, str],
    **overrides: object,
) -> dict[str, object]:
    response = client.post("/api/events", json=_event_payload(**overrides), headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def _book(
    client: TestClient,
    headers: dict[str, str],
    event_id: int,
    tickets: object = 1,
):
    return client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": tickets},
        headers=headers,
    )


def _price(value: object) -> Decimal:
    return Decimal(str(value))


@pytest.fixture
def admin_headers(auth_client: TestClient, db_session: Session) -> dict[str, str]:
    create_admin_user(
        db_session,
        email=ADMIN_EMAIL,
        password=ADMIN_PASSWORD,
        full_name="Booking Admin",
    )
    response = auth_client.post(
        "/api/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _register_and_login(
    client: TestClient,
    *,
    email: str,
    password: str,
    full_name: str,
) -> dict[str, str]:
    register = client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": full_name},
    )
    assert register.status_code == 201, register.text
    response = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture
def customer_headers(auth_client: TestClient) -> dict[str, str]:
    return _register_and_login(
        auth_client,
        email=CUSTOMER_EMAIL,
        password=CUSTOMER_PASSWORD,
        full_name="Booking Customer",
    )


@pytest.fixture
def other_headers(auth_client: TestClient) -> dict[str, str]:
    return _register_and_login(
        auth_client,
        email=OTHER_EMAIL,
        password=OTHER_PASSWORD,
        full_name="Other Customer",
    )


def test_bookings_migration_creates_expected_schema(postgres_engine) -> None:
    inspector = inspect(postgres_engine)
    columns = {column["name"] for column in inspector.get_columns("bookings")}

    assert {
        "id",
        "user_id",
        "event_id",
        "ticket_count",
        "unit_price",
        "total_price",
        "status",
        "booked_at",
        "cancelled_at",
    } <= columns

    check_constraints = {
        constraint["name"] for constraint in inspector.get_check_constraints("bookings")
    }
    assert {
        "ck_bookings_ticket_count_positive",
        "ck_bookings_unit_price_non_negative",
        "ck_bookings_total_price_non_negative",
    } <= check_constraints

    indexes = {index["name"] for index in inspector.get_indexes("bookings")}
    assert {"ix_bookings_user_id", "ix_bookings_event_id"} <= indexes

    foreign_keys = {fk["referred_table"] for fk in inspector.get_foreign_keys("bookings")}
    assert {"users", "events"} <= foreign_keys

    with postgres_engine.connect() as connection:
        revision = connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    assert revision == "0003_create_bookings"


def test_authenticated_user_can_book_tickets_and_snapshot_price(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    customer_headers: dict[str, str],
    db_session: Session,
) -> None:
    event = _create_event(auth_client, admin_headers, available_seats=10, ticket_price="150.00")

    response = _book(auth_client, customer_headers, event["id"], 2)

    assert response.status_code == 201
    body = response.json()
    assert body["event"]["id"] == event["id"]
    assert body["event"]["code"] == event["code"]
    assert body["ticket_count"] == 2
    assert _price(body["unit_price"]) == Decimal("150.00")
    assert _price(body["total_price"]) == Decimal("300.00")
    assert body["status"] == "CONFIRMED"
    assert body["booked_at"]
    assert body["cancelled_at"] is None

    stored_event = db_session.get(Event, event["id"])
    assert stored_event is not None
    assert stored_event.available_seats == 8

    booking = db_session.get(Booking, body["id"])
    assert booking is not None
    assert booking.user_id > 0
    assert booking.event_id == event["id"]
    assert booking.ticket_count == 2
    assert booking.unit_price == Decimal("150.00")
    assert booking.total_price == Decimal("300.00")
    assert booking.status == BookingStatus.CONFIRMED

    auth_client.put(
        f"/api/events/{event['id']}",
        json={"ticket_price": "200.00"},
        headers=admin_headers,
    )
    me = auth_client.get("/api/bookings/me", headers=customer_headers)
    assert me.status_code == 200
    assert _price(me.json()[0]["total_price"]) == Decimal("300.00")


def test_booking_requires_authentication_and_valid_payload(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    db_session: Session,
) -> None:
    event = _create_event(auth_client, admin_headers, available_seats=5)

    unauthenticated = _book(auth_client, {}, event["id"], 1)
    assert unauthenticated.status_code == 401

    for tickets in (0, -1, 1.5, "2", True, None):
        response = auth_client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": tickets},
            headers={"Authorization": "Bearer invalid"},
        )
        assert response.status_code in {401, 422}

    missing = _book(auth_client, {"Authorization": "Bearer invalid"}, event["id"], 1)
    assert missing.status_code == 401

    unknown = auth_client.post(
        "/api/events/999999/book",
        json={"tickets": 1},
        headers={"Authorization": "Bearer invalid"},
    )
    assert unknown.status_code == 401

    stored = db_session.get(Event, event["id"])
    assert stored is not None
    assert stored.available_seats == 5
    assert db_session.scalar(select(func.count()).select_from(Booking)) == 0


def test_booking_rejects_invalid_ticket_counts_with_valid_authentication(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    customer_headers: dict[str, str],
    db_session: Session,
) -> None:
    event = _create_event(auth_client, admin_headers, available_seats=5)

    for tickets in (0, -1, 1.5, "2", True, None):
        response = _book(auth_client, customer_headers, event["id"], tickets)
        assert response.status_code == 422

    db_session.expire_all()
    stored = db_session.get(Event, event["id"])
    assert stored is not None
    assert stored.available_seats == 5
    assert db_session.scalar(select(func.count()).select_from(Booking)) == 0


def test_booking_rejects_missing_event_and_past_event_without_changing_seats(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    customer_headers: dict[str, str],
    db_session: Session,
) -> None:
    missing = _book(auth_client, customer_headers, 999999, 1)
    assert missing.status_code == 404
    assert missing.json() == {"detail": "Event not found"}

    past_event = Event(
        code=f"PAST-{uuid4().hex[:8].upper()}",
        name="Past Event",
        venue="Old Hall",
        category="Music",
        starts_at=datetime.now(UTC) - timedelta(days=1),
        ticket_price=Decimal("50.00"),
        available_seats=5,
    )
    db_session.add(past_event)
    db_session.flush()

    response = _book(auth_client, customer_headers, past_event.id, 1)
    assert response.status_code == 409
    assert response.json() == {"detail": "Event has already started"}
    db_session.refresh(past_event)
    assert past_event.available_seats == 5
    assert db_session.scalar(select(func.count()).select_from(Booking)) == 0


def test_booking_cannot_exceed_available_seats(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    customer_headers: dict[str, str],
    db_session: Session,
) -> None:
    event = _create_event(auth_client, admin_headers, available_seats=3)

    first = _book(auth_client, customer_headers, event["id"], 3)
    assert first.status_code == 201

    sold_out = _book(auth_client, customer_headers, event["id"], 1)
    assert sold_out.status_code == 409
    assert sold_out.json() == {"detail": "Not enough seats available"}

    db_session.expire_all()
    stored = db_session.get(Event, event["id"])
    assert stored is not None
    assert stored.available_seats == 0
    assert db_session.scalar(select(func.count()).select_from(Booking)) == 1


def test_customer_can_list_and_cancel_own_booking_and_seats_restore_once(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    customer_headers: dict[str, str],
    other_headers: dict[str, str],
    db_session: Session,
) -> None:
    event = _create_event(auth_client, admin_headers, available_seats=10)
    booking = _book(auth_client, customer_headers, event["id"], 2).json()

    other_list = auth_client.get("/api/bookings/me", headers=other_headers)
    assert other_list.status_code == 200
    assert other_list.json() == []

    forbidden = auth_client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=other_headers,
    )
    assert forbidden.status_code == 403
    assert forbidden.json() == {"detail": "You can only cancel your own bookings"}

    cancelled = auth_client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=customer_headers,
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "CANCELLED"
    assert cancelled.json()["cancelled_at"]

    db_session.expire_all()
    stored = db_session.get(Event, event["id"])
    assert stored is not None
    assert stored.available_seats == 10

    second_cancel = auth_client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=customer_headers,
    )
    assert second_cancel.status_code == 409
    assert second_cancel.json() == {"detail": "Booking is already cancelled"}
    db_session.expire_all()
    stored = db_session.get(Event, event["id"])
    assert stored is not None
    assert stored.available_seats == 10

    my_bookings = auth_client.get("/api/bookings/me", headers=customer_headers)
    assert my_bookings.status_code == 200
    assert [item["id"] for item in my_bookings.json()] == [booking["id"]]
    assert my_bookings.json()[0]["status"] == "CANCELLED"


def test_cancellation_rejects_missing_booking_and_started_event(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    customer_headers: dict[str, str],
    db_session: Session,
) -> None:
    missing = auth_client.post(
        "/api/bookings/999999/cancel",
        headers=customer_headers,
    )
    assert missing.status_code == 404
    assert missing.json() == {"detail": "Booking not found"}

    event = _create_event(auth_client, admin_headers, available_seats=5)
    booking = _book(auth_client, customer_headers, event["id"], 1).json()

    stored_event = db_session.get(Event, event["id"])
    assert stored_event is not None
    stored_event.starts_at = datetime.now(UTC) - timedelta(minutes=1)
    db_session.commit()

    response = auth_client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=customer_headers,
    )
    assert response.status_code == 409
    assert response.json() == {"detail": "Event has already started"}
    db_session.expire_all()
    stored_event = db_session.get(Event, event["id"])
    assert stored_event is not None
    assert stored_event.available_seats == 4


def test_my_bookings_returns_only_the_authenticated_users_history(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    customer_headers: dict[str, str],
    other_headers: dict[str, str],
) -> None:
    first_event = _create_event(auth_client, admin_headers, available_seats=5)
    second_event = _create_event(auth_client, admin_headers, available_seats=5)
    first = _book(auth_client, customer_headers, first_event["id"], 1).json()
    second = _book(auth_client, other_headers, second_event["id"], 1).json()

    customer_bookings = auth_client.get("/api/bookings/me", headers=customer_headers)
    other_bookings = auth_client.get("/api/bookings/me", headers=other_headers)

    assert [item["id"] for item in customer_bookings.json()] == [first["id"]]
    assert [item["id"] for item in other_bookings.json()] == [second["id"]]


def test_admin_can_add_seats_and_invalid_or_overflow_requests_are_rejected(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    customer_headers: dict[str, str],
    db_session: Session,
) -> None:
    event = _create_event(auth_client, admin_headers, available_seats=10)

    added = auth_client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 5},
        headers=admin_headers,
    )
    assert added.status_code == 200
    assert added.json()["available_seats"] == 15

    forbidden = auth_client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 1},
        headers=customer_headers,
    )
    assert forbidden.status_code == 403

    unauthenticated = auth_client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 1},
    )
    assert unauthenticated.status_code == 401

    for seats in (0, -1, 1.5, "3", True):
        response = auth_client.post(
            f"/api/events/{event['id']}/add-seats",
            json={"seats": seats},
            headers=admin_headers,
        )
        assert response.status_code == 422

    missing = auth_client.post(
        "/api/events/999999/add-seats",
        json={"seats": 1},
        headers=admin_headers,
    )
    assert missing.status_code == 404

    overflow_event = _create_event(
        auth_client,
        admin_headers,
        available_seats=MAX_SEATS - 1,
    )
    overflow = auth_client.post(
        f"/api/events/{overflow_event['id']}/add-seats",
        json={"seats": 2},
        headers=admin_headers,
    )
    assert overflow.status_code == 409
    assert overflow.json() == {"detail": "Seat count exceeds supported maximum"}


def test_event_with_booking_history_cannot_be_deleted(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    customer_headers: dict[str, str],
    db_session: Session,
) -> None:
    event = _create_event(auth_client, admin_headers, available_seats=5)
    booking = _book(auth_client, customer_headers, event["id"], 1).json()

    confirmed_delete = auth_client.delete(f"/api/events/{event['id']}", headers=admin_headers)
    assert confirmed_delete.status_code == 409
    assert confirmed_delete.json() == {"detail": "Event has bookings and cannot be deleted"}

    auth_client.post(f"/api/bookings/{booking['id']}/cancel", headers=customer_headers)
    cancelled_delete = auth_client.delete(f"/api/events/{event['id']}", headers=admin_headers)
    assert cancelled_delete.status_code == 409
    assert cancelled_delete.json() == {"detail": "Event has bookings and cannot be deleted"}

    db_session.expire_all()
    assert db_session.get(Event, event["id"]) is not None


def test_search_supports_date_price_range_and_pagination(
    auth_client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    now = datetime.now(UTC)
    first = _create_event(
        auth_client,
        admin_headers,
        name="First Event",
        category="Music",
        starts_at=(now + timedelta(days=2)).isoformat(),
        ticket_price="50.00",
    )
    second = _create_event(
        auth_client,
        admin_headers,
        name="Second Event",
        category="Conference",
        starts_at=(now + timedelta(days=10)).isoformat(),
        ticket_price="150.00",
    )
    third = _create_event(
        auth_client,
        admin_headers,
        name="Third Event",
        category="Music",
        starts_at=(now + timedelta(days=20)).isoformat(),
        ticket_price="250.00",
    )

    by_price = auth_client.get(
        "/api/events/search",
        params={"min_price": "100.00", "max_price": "200.00"},
    )
    assert [event["id"] for event in by_price.json()] == [second["id"]]

    by_date = auth_client.get(
        "/api/events/search",
        params={
            "date_from": (now + timedelta(days=5)).isoformat(),
            "date_to": (now + timedelta(days=15)).isoformat(),
        },
    )
    assert [event["id"] for event in by_date.json()] == [second["id"]]

    combined = auth_client.get(
        "/api/events/search",
        params={"category": "music", "min_price": "100.00"},
    )
    assert [event["id"] for event in combined.json()] == [third["id"]]

    paginated = auth_client.get("/api/events", params={"limit": 1, "offset": 1})
    assert paginated.status_code == 200
    assert [event["id"] for event in paginated.json()] == [second["id"]]

    invalid_dates = auth_client.get(
        "/api/events/search",
        params={
            "date_from": (now + timedelta(days=10)).isoformat(),
            "date_to": (now + timedelta(days=2)).isoformat(),
        },
    )
    assert invalid_dates.status_code == 422

    invalid_prices = auth_client.get(
        "/api/events/search",
        params={"min_price": "200.00", "max_price": "100.00"},
    )
    assert invalid_prices.status_code == 422

    assert first["id"] not in [event["id"] for event in by_price.json()]


def test_concurrent_booking_never_oversells(postgres_engine) -> None:
    email = f"race-{uuid4().hex}@example.com"
    code = f"RACE-{uuid4().hex[:10].upper()}"
    user_id: int | None = None
    event_id: int | None = None

    try:
        with Session(postgres_engine) as setup:
            user = User(
                email=email,
                password_hash="not-used-by-service",
                full_name="Race User",
                role=UserRole.USER,
            )
            event = Event(
                code=code,
                name="Last Seat",
                venue="Race Hall",
                category="Test",
                starts_at=datetime.now(UTC) + timedelta(days=3),
                ticket_price=Decimal("100.00"),
                available_seats=1,
            )
            setup.add_all([user, event])
            setup.commit()
            user_id = user.id
            event_id = event.id

        barrier = threading.Barrier(2)
        results: list[str] = []

        def worker() -> None:
            with Session(postgres_engine) as session:
                barrier.wait()
                try:
                    book_tickets(session, user_id=user_id, event_id=event_id, tickets=1)
                    results.append("booked")
                except InsufficientSeatsError:
                    results.append("insufficient")

        threads = [threading.Thread(target=worker) for _ in range(2)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(timeout=20)

        assert sorted(results) == ["booked", "insufficient"]

        with Session(postgres_engine) as check:
            stored_event = check.get(Event, event_id)
            assert stored_event is not None
            assert stored_event.available_seats == 0
            booking_count = check.scalar(
                select(func.count()).select_from(Booking).where(Booking.event_id == event_id)
            )
            assert booking_count == 1
    finally:
        with Session(postgres_engine) as cleanup:
            if event_id is not None:
                cleanup.execute(delete(Booking).where(Booking.event_id == event_id))
                cleanup.execute(delete(Event).where(Event.id == event_id))
            if user_id is not None:
                cleanup.execute(delete(User).where(User.id == user_id))
            cleanup.commit()


def test_auth_me_returns_the_current_user(
    auth_client: TestClient,
    customer_headers: dict[str, str],
) -> None:
    response = auth_client.get("/api/auth/me", headers=customer_headers)

    assert response.status_code == 200
    assert response.json()["email"] == CUSTOMER_EMAIL
    assert response.json()["role"] == "USER"
    assert "password" not in response.json()

    unauthenticated = auth_client.get("/api/auth/me")
    assert unauthenticated.status_code == 401


def test_admin_events_endpoint_enforces_role_and_reports_booking_metrics(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    customer_headers: dict[str, str],
    db_session: Session,
) -> None:
    assert auth_client.get("/api/events/admin").status_code == 401
    assert auth_client.get("/api/events/admin", headers=customer_headers).status_code == 403

    upcoming = _create_event(
        auth_client,
        admin_headers,
        name="Upcoming Gala",
        ticket_price="100.00",
        available_seats=10,
    )
    first_booking = _book(auth_client, customer_headers, upcoming["id"], 2).json()
    second_booking = _book(auth_client, customer_headers, upcoming["id"], 3).json()
    cancel_resp = auth_client.post(
        f"/api/bookings/{second_booking['id']}/cancel",
        headers=customer_headers,
    )
    assert cancel_resp.status_code == 200

    past_event = Event(
        code=f"PAST-{uuid4().hex[:8].upper()}",
        name="Past Concert",
        venue="Historic Hall",
        category="Music",
        starts_at=datetime.now(UTC) - timedelta(days=2),
        ticket_price=Decimal("75.00"),
        available_seats=5,
    )
    db_session.add(past_event)
    db_session.flush()

    all_resp = auth_client.get("/api/events/admin", headers=admin_headers)
    assert all_resp.status_code == 200
    by_id = {item["id"]: item for item in all_resp.json()}
    assert upcoming["id"] in by_id
    assert past_event.id in by_id

    upcoming_row = by_id[upcoming["id"]]
    assert upcoming_row["confirmed_bookings_count"] == 1
    assert upcoming_row["total_bookings_count"] == 2
    assert upcoming_row["tickets_sold"] == 2
    assert _price(upcoming_row["revenue"]) == Decimal("200.00")
    assert first_booking["id"] != second_booking["id"]

    past_only = auth_client.get(
        "/api/events/admin",
        params={"status": "past", "q": "historic"},
        headers=admin_headers,
    )
    assert past_only.status_code == 200
    assert [item["id"] for item in past_only.json()] == [past_event.id]

    upcoming_only = auth_client.get(
        "/api/events/admin",
        params={"status": "upcoming"},
        headers=admin_headers,
    )
    assert upcoming_only.status_code == 200
    assert [item["id"] for item in upcoming_only.json()] == [upcoming["id"]]
