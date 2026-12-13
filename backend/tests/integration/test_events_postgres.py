from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, inspect, select, text
from sqlalchemy.orm import Session

from app.models.event import Event
from app.services.auth import create_admin_user

pytestmark = pytest.mark.integration

ADMIN_EMAIL = "event-admin@example.com"
ADMIN_PASSWORD = "AdminCorrectHorseBatteryStaple1"
USER_EMAIL = "event-user@example.com"
USER_PASSWORD = "UserCorrectHorseBatteryStaple1"


def _event_payload(**overrides: object) -> dict[str, object]:
    starts_at = datetime.now(UTC) + timedelta(days=7)
    payload: dict[str, object] = {
        "code": "evt-100",
        "name": "  Summer Music Night  ",
        "venue": "  City Hall  ",
        "category": "  Music  ",
        "starts_at": starts_at.isoformat(),
        "ticket_price": "150.00",
        "available_seats": 100,
    }
    payload.update(overrides)
    return payload


def _create_event(
    client: TestClient,
    headers: dict[str, str],
    payload: dict[str, object] | None = None,
):
    return client.post("/api/events", json=payload or _event_payload(), headers=headers)


def _parse_datetime(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _price(body: dict[str, object]) -> Decimal:
    return Decimal(str(body["ticket_price"]))


@pytest.fixture
def admin_headers(auth_client: TestClient, db_session: Session) -> dict[str, str]:
    create_admin_user(
        db_session,
        email=ADMIN_EMAIL,
        password=ADMIN_PASSWORD,
        full_name="Event Admin",
    )
    response = auth_client.post(
        "/api/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture
def user_headers(auth_client: TestClient) -> dict[str, str]:
    register = auth_client.post(
        "/api/auth/register",
        json={
            "email": USER_EMAIL,
            "password": USER_PASSWORD,
            "full_name": "Event User",
        },
    )
    assert register.status_code == 201
    response = auth_client.post(
        "/api/auth/login",
        json={"email": USER_EMAIL, "password": USER_PASSWORD},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_events_migration_creates_expected_schema(postgres_engine) -> None:
    inspector = inspect(postgres_engine)
    columns = {column["name"] for column in inspector.get_columns("events")}

    assert {
        "id",
        "code",
        "name",
        "venue",
        "category",
        "starts_at",
        "ticket_price",
        "available_seats",
        "created_at",
        "updated_at",
    } <= columns

    unique_constraints = {
        constraint["name"] for constraint in inspector.get_unique_constraints("events")
    }
    assert "uq_events_code" in unique_constraints

    check_constraints = {
        constraint["name"] for constraint in inspector.get_check_constraints("events")
    }
    assert {
        "ck_events_ticket_price_non_negative",
        "ck_events_available_seats_non_negative",
    } <= check_constraints

    indexes = {index["name"] for index in inspector.get_indexes("events")}
    assert {"ix_events_starts_at", "ix_events_category"} <= indexes

    with postgres_engine.connect() as connection:
        revision = connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    assert revision == "0003_create_bookings"


def test_admin_can_create_event(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    db_session: Session,
) -> None:
    payload = _event_payload()

    response = _create_event(auth_client, admin_headers, payload)

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {
        "id",
        "code",
        "name",
        "venue",
        "category",
        "starts_at",
        "ticket_price",
        "available_seats",
        "created_at",
        "updated_at",
    }
    assert body["id"] > 0
    assert body["code"] == "EVT-100"
    assert body["name"] == "Summer Music Night"
    assert body["venue"] == "City Hall"
    assert body["category"] == "Music"
    assert _parse_datetime(body["starts_at"]) == _parse_datetime(payload["starts_at"])
    assert _price(body) == Decimal("150.00")
    assert body["available_seats"] == 100
    assert body["created_at"]
    assert body["updated_at"]

    event = db_session.get(Event, body["id"])
    assert event is not None
    assert event.code == "EVT-100"
    assert event.ticket_price == Decimal("150.00")


def test_create_event_requires_admin(
    auth_client: TestClient,
    user_headers: dict[str, str],
    db_session: Session,
) -> None:
    unauthenticated = _create_event(auth_client, {}, _event_payload(code="EVT-401"))
    assert unauthenticated.status_code == 401

    forbidden = _create_event(auth_client, user_headers, _event_payload(code="EVT-403"))
    assert forbidden.status_code == 403

    assert db_session.scalar(select(func.count()).select_from(Event)) == 0


def test_create_event_rejects_duplicate_code_case_insensitively(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    db_session: Session,
) -> None:
    assert _create_event(auth_client, admin_headers).status_code == 201

    duplicate = _create_event(
        auth_client,
        admin_headers,
        _event_payload(code="  EvT-100  ", name="Another Event"),
    )

    assert duplicate.status_code == 409
    assert duplicate.json() == {"detail": "An event with this code already exists"}
    assert db_session.scalar(select(func.count()).select_from(Event)) == 1


@pytest.mark.parametrize(
    "overrides",
    [
        {"ticket_price": "-0.01"},
        {"available_seats": -1},
        {"available_seats": 1.5},
        {"available_seats": 2_147_483_648},
        {"starts_at": (datetime.now(UTC) - timedelta(days=1)).isoformat()},
        {"starts_at": (datetime.now() + timedelta(days=7)).isoformat()},
        {"name": "   "},
        {"category": ""},
        {"code": "   "},
        {"unexpected": "field"},
    ],
)
def test_create_event_rejects_invalid_payload(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    db_session: Session,
    overrides: dict[str, object],
) -> None:
    response = _create_event(auth_client, admin_headers, _event_payload(**overrides))

    assert response.status_code == 422
    assert db_session.scalar(select(func.count()).select_from(Event)) == 0


def test_create_event_allows_zero_price_and_zero_seats(
    auth_client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    response = _create_event(
        auth_client,
        admin_headers,
        _event_payload(code="FREE-1", ticket_price="0", available_seats=0),
    )

    assert response.status_code == 201
    body = response.json()
    assert _price(body) == Decimal("0")
    assert body["available_seats"] == 0


def test_list_events_returns_only_upcoming_in_start_order(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    db_session: Session,
) -> None:
    near = datetime.now(UTC) + timedelta(days=2)
    far = datetime.now(UTC) + timedelta(days=20)
    past = datetime.now(UTC) - timedelta(days=1)

    for code, starts_at in (
        ("FAR-1", far),
        ("NEAR-1", near),
    ):
        response = _create_event(
            auth_client,
            admin_headers,
            _event_payload(code=code, starts_at=starts_at.isoformat()),
        )
        assert response.status_code == 201

    db_session.add(
        Event(
            code="PAST-1",
            name="Past Event",
            venue="Old Hall",
            category="Music",
            starts_at=past,
            ticket_price=Decimal("150.00"),
            available_seats=100,
        )
    )
    db_session.flush()

    response = auth_client.get("/api/events")

    assert response.status_code == 200
    assert [event["code"] for event in response.json()] == ["NEAR-1", "FAR-1"]


def test_search_matches_event_fields_case_insensitively_and_excludes_past(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    db_session: Session,
) -> None:
    future = datetime.now(UTC) + timedelta(days=5)
    past = datetime.now(UTC) - timedelta(days=1)
    events = [
        _event_payload(
            code="JAZZ-1",
            name="Jazz Night",
            venue="Blue Hall",
            category="Music",
            starts_at=future.isoformat(),
        ),
        _event_payload(
            code="TECH-2",
            name="Tech Summit",
            venue="Convention Center",
            category="Conference",
            starts_at=future.isoformat(),
        ),
    ]
    for payload in events:
        response = _create_event(auth_client, admin_headers, payload)
        assert response.status_code == 201

    db_session.add(
        Event(
            code="OLD-3",
            name="Past Jazz",
            venue="Blue Hall",
            category="Music",
            starts_at=past,
            ticket_price=Decimal("150.00"),
            available_seats=100,
        )
    )
    db_session.flush()

    by_name = auth_client.get("/api/events/search", params={"q": "jazz"})
    assert by_name.status_code == 200
    assert [event["code"] for event in by_name.json()] == ["JAZZ-1"]

    by_venue = auth_client.get("/api/events/search", params={"q": "blue hall"})
    assert [event["code"] for event in by_venue.json()] == ["JAZZ-1"]

    by_category = auth_client.get("/api/events/search", params={"q": "MUSIC"})
    assert [event["code"] for event in by_category.json()] == ["JAZZ-1"]

    by_code = auth_client.get("/api/events/search", params={"q": "tech-2"})
    assert [event["code"] for event in by_code.json()] == ["TECH-2"]

    by_category_filter = auth_client.get("/api/events/search", params={"category": "conference"})
    assert [event["code"] for event in by_category_filter.json()] == ["TECH-2"]

    by_venue_filter = auth_client.get("/api/events/search", params={"venue": "blue hall"})
    assert [event["code"] for event in by_venue_filter.json()] == ["JAZZ-1"]

    no_results = auth_client.get("/api/events/search", params={"q": "no-such-event"})
    assert no_results.status_code == 200
    assert no_results.json() == []


def test_search_treats_sql_wildcards_literally_and_limits_query_length(
    auth_client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    future = datetime.now(UTC) + timedelta(days=5)
    response = _create_event(
        auth_client,
        admin_headers,
        _event_payload(
            code="WILD-1",
            name="Jazz Night",
            starts_at=future.isoformat(),
        ),
    )
    assert response.status_code == 201

    for wildcard in ("%", "_", "\\"):
        result = auth_client.get("/api/events/search", params={"q": wildcard})
        assert result.status_code == 200
        assert result.json() == []

    too_long = auth_client.get("/api/events/search", params={"q": "x" * 101})
    assert too_long.status_code == 422


def test_admin_can_update_event_partially(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    db_session: Session,
) -> None:
    created = _create_event(auth_client, admin_headers).json()

    response = auth_client.put(
        f"/api/events/{created['id']}",
        json={
            "code": "  evt-101  ",
            "name": "  Updated Name  ",
            "ticket_price": "99.50",
            "available_seats": 42,
        },
        headers=admin_headers,
    )

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == created["id"]
    assert body["code"] == "EVT-101"
    assert body["name"] == "Updated Name"
    assert _price(body) == Decimal("99.50")
    assert body["available_seats"] == 42
    assert body["venue"] == created["venue"]
    assert body["category"] == created["category"]
    assert _parse_datetime(body["starts_at"]) == _parse_datetime(created["starts_at"])

    event = db_session.get(Event, created["id"])
    assert event is not None
    assert event.code == "EVT-101"
    assert event.name == "Updated Name"


def test_update_event_allows_its_own_existing_code(
    auth_client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    created = _create_event(auth_client, admin_headers).json()

    response = auth_client.put(
        f"/api/events/{created['id']}",
        json={"code": "  evt-100  "},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["code"] == "EVT-100"


def test_update_event_rejects_duplicate_code(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    db_session: Session,
) -> None:
    first = _create_event(auth_client, admin_headers, _event_payload(code="EVT-200")).json()
    second = _create_event(auth_client, admin_headers, _event_payload(code="EVT-201")).json()

    response = auth_client.put(
        f"/api/events/{second['id']}",
        json={"code": " evt-200 "},
        headers=admin_headers,
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "An event with this code already exists"}
    db_session.expire_all()
    unchanged = db_session.get(Event, second["id"])
    assert unchanged is not None
    assert unchanged.code == "EVT-201"
    assert db_session.get(Event, first["id"]) is not None


def test_update_event_requires_admin(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    created = _create_event(auth_client, admin_headers).json()

    unauthenticated = auth_client.put(f"/api/events/{created['id']}", json={"name": "Denied"})
    assert unauthenticated.status_code == 401

    forbidden = auth_client.put(
        f"/api/events/{created['id']}",
        json={"name": "Denied"},
        headers=user_headers,
    )
    assert forbidden.status_code == 403


@pytest.mark.parametrize(
    "payload",
    [
        {"name": "   "},
        {"ticket_price": "-1"},
        {"available_seats": -5},
        {"starts_at": (datetime.now(UTC) - timedelta(days=1)).isoformat()},
        {},
    ],
)
def test_update_event_rejects_invalid_payload(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    payload: dict[str, object],
) -> None:
    created = _create_event(auth_client, admin_headers).json()

    response = auth_client.put(f"/api/events/{created['id']}", json=payload, headers=admin_headers)

    assert response.status_code == 422


def test_update_missing_event_returns_404(
    auth_client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    response = auth_client.put(
        "/api/events/999999", json={"name": "Missing"}, headers=admin_headers
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Event not found"}


def test_admin_can_delete_event(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    db_session: Session,
) -> None:
    created = _create_event(auth_client, admin_headers).json()

    response = auth_client.delete(f"/api/events/{created['id']}", headers=admin_headers)

    assert response.status_code == 204
    assert response.content == b""
    assert db_session.get(Event, created["id"]) is None
    listed = auth_client.get("/api/events")
    assert created["id"] not in [event["id"] for event in listed.json()]


def test_get_event_returns_the_event_or_404(
    auth_client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    created = _create_event(auth_client, admin_headers).json()

    response = auth_client.get(f"/api/events/{created['id']}")

    assert response.status_code == 200
    assert response.json()["id"] == created["id"]
    assert response.json()["code"] == created["code"]

    missing = auth_client.get("/api/events/999999")
    assert missing.status_code == 404
    assert missing.json() == {"detail": "Event not found"}


def test_delete_event_requires_admin_and_returns_404_when_missing(
    auth_client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    created = _create_event(auth_client, admin_headers).json()

    unauthenticated = auth_client.delete(f"/api/events/{created['id']}")
    assert unauthenticated.status_code == 401

    forbidden = auth_client.delete(f"/api/events/{created['id']}", headers=user_headers)
    assert forbidden.status_code == 403

    missing = auth_client.delete("/api/events/999999", headers=admin_headers)
    assert missing.status_code == 404
    assert missing.json() == {"detail": "Event not found"}
