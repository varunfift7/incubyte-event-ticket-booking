import sys
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import DatabaseSettings
from app.db.engine import create_database_engine
from app.db.session import create_session_factory
from app.models.event import Event


def build_sample_events(now: datetime | None = None) -> list[dict[str, object]]:
    """Return a curated catalog of upcoming sample events across categories and venues."""
    base = (now or datetime.now(UTC)).replace(minute=0, second=0, microsecond=0)
    return [
        {
            "code": "EVT-NEO01",
            "name": "Neon Pulse Live Concert",
            "venue": "Skyline Arena, Bengaluru",
            "category": "Music",
            "starts_at": base + timedelta(hours=6),
            "ticket_price": Decimal("799.00"),
            "available_seats": 48,
        },
        {
            "code": "EVT-TECH2",
            "name": "AI & Cloud Builders Summit",
            "venue": "Grand Convention Center, Hyderabad",
            "category": "Tech",
            "starts_at": base + timedelta(days=1, hours=3),
            "ticket_price": Decimal("1499.00"),
            "available_seats": 120,
        },
        {
            "code": "EVT-JAZZ3",
            "name": "Midnight Velvet Jazz Night",
            "venue": "Blue Note Courtyard, Mumbai",
            "category": "Music",
            "starts_at": base + timedelta(days=2, hours=8),
            "ticket_price": Decimal("599.00"),
            "available_seats": 4,
        },
        {
            "code": "EVT-THEA4",
            "name": "Hamlet: Modern Stage Edition",
            "venue": "Royal Opera House, Mumbai",
            "category": "Theater",
            "starts_at": base + timedelta(days=3, hours=7),
            "ticket_price": Decimal("699.00"),
            "available_seats": 34,
        },
        {
            "code": "EVT-CONF5",
            "name": "Product Craft & Design Forum",
            "venue": "TechPark Auditorium, Pune",
            "category": "Conference",
            "starts_at": base + timedelta(days=5, hours=2),
            "ticket_price": Decimal("1299.00"),
            "available_seats": 85,
        },
        {
            "code": "EVT-WORK6",
            "name": "Full-Stack Systems Workshop",
            "venue": "Innovate Hub, Bengaluru",
            "category": "Workshop",
            "starts_at": base + timedelta(days=6, hours=4),
            "ticket_price": Decimal("0.00"),
            "available_seats": 25,
        },
        {
            "code": "EVT-SPRT7",
            "name": "City Night Marathon & Expo",
            "venue": "Marina Promenade, Chennai",
            "category": "Sports",
            "starts_at": base + timedelta(days=8, hours=1),
            "ticket_price": Decimal("499.00"),
            "available_seats": 200,
        },
        {
            "code": "EVT-DJ008",
            "name": "Afterhours Collider DJ Set",
            "venue": "Warehouse District 9, Delhi",
            "category": "Music",
            "starts_at": base + timedelta(days=10, hours=9),
            "ticket_price": Decimal("899.00"),
            "available_seats": 0,
        },
        {
            "code": "EVT-ART09",
            "name": "Lumina Digital Art Showcase",
            "venue": "Modern Art Pavilion, Kochi",
            "category": "Arts",
            "starts_at": base + timedelta(days=12, hours=5),
            "ticket_price": Decimal("349.00"),
            "available_seats": 60,
        },
        {
            "code": "EVT-COM10",
            "name": "Saturday Stand-Up Collective",
            "venue": "Canvas Laugh Club, Gurugram",
            "category": "Comedy",
            "starts_at": base + timedelta(days=14, hours=8),
            "ticket_price": Decimal("499.00"),
            "available_seats": 18,
        },
        {
            "code": "EVT-FOOD1",
            "name": "Street Flame Culinary Night",
            "venue": "Riverside Plaza, Ahmedabad",
            "category": "Food",
            "starts_at": base + timedelta(days=17, hours=6),
            "ticket_price": Decimal("299.00"),
            "available_seats": 75,
        },
        {
            "code": "EVT-TECH12",
            "name": "Open Source & DevOps Conf",
            "venue": "International Tech Centre, Bengaluru",
            "category": "Tech",
            "starts_at": base + timedelta(days=21, hours=2),
            "ticket_price": Decimal("999.00"),
            "available_seats": 140,
        },
    ]


def seed_sample_events(session: Session, *, now: datetime | None = None) -> int:
    """Insert missing sample events by unique code without duplicating existing rows."""
    candidates = build_sample_events(now=now)
    existing_codes = set(session.scalars(select(Event.code)).all())
    created = 0
    for item in candidates:
        if item["code"] in existing_codes:
            continue
        session.add(Event(**item))
        created += 1

    if created > 0:
        session.commit()
    return created


def main() -> int:
    try:
        settings = DatabaseSettings()
    except Exception:
        print("DATABASE_URL is missing or invalid.", file=sys.stderr)
        return 2

    engine = create_database_engine(settings.database_url)
    session_factory = create_session_factory(engine)
    session = session_factory()
    try:
        created = seed_sample_events(session)
    except SQLAlchemyError:
        session.rollback()
        print("Could not seed sample events because a database error occurred.", file=sys.stderr)
        return 1
    finally:
        session.close()
        engine.dispose()

    print(f"Seeded {created} sample events.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
