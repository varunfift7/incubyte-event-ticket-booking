import pytest

from app.services.events import normalize_event_code


def test_normalize_event_code_trims_and_uppercases() -> None:
    assert normalize_event_code("  evt-100  ") == "EVT-100"


def test_normalize_event_code_rejects_blank_value() -> None:
    with pytest.raises(ValueError, match="must not be blank"):
        normalize_event_code("   ")
