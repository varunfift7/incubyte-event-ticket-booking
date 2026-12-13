import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.cli.seed_events import seed_sample_events
from app.models.event import Event

pytestmark = pytest.mark.integration


def test_seed_sample_events_inserts_catalog_and_is_idempotent(db_session: Session) -> None:
    initial_count = db_session.scalar(select(func.count()).select_from(Event)) or 0

    first_inserted = seed_sample_events(db_session)
    second_inserted = seed_sample_events(db_session)

    assert first_inserted == 12
    assert second_inserted == 0
    final_count = db_session.scalar(select(func.count()).select_from(Event))
    assert final_count == initial_count + 12
