import pytest
from sqlalchemy.orm import Session

from app.cli.create_admin import AdminBootstrapError, create_admin_from_environment
from app.core.security import verify_password
from app.models.user import UserRole

pytestmark = pytest.mark.integration

ADMIN_PASSWORD = "AdminCorrectHorseBatteryStaple1"
ADMIN_ENV = {
    "ADMIN_EMAIL": "Admin@Example.com",
    "ADMIN_PASSWORD": ADMIN_PASSWORD,
    "ADMIN_FULL_NAME": "Assessment Admin",
}


def test_admin_bootstrap_creates_admin_from_environment(db_session: Session) -> None:
    user = create_admin_from_environment(db_session, ADMIN_ENV)

    assert user.email == "admin@example.com"
    assert user.full_name == "Assessment Admin"
    assert user.role == UserRole.ADMIN
    assert user.password_hash != ADMIN_PASSWORD
    assert verify_password(ADMIN_PASSWORD, user.password_hash) is True


def test_admin_bootstrap_rejects_missing_values_without_echoing_secrets(
    db_session: Session,
) -> None:
    env = {"ADMIN_EMAIL": "admin@example.com", "ADMIN_PASSWORD": ADMIN_PASSWORD}

    with pytest.raises(AdminBootstrapError) as exc_info:
        create_admin_from_environment(db_session, env)

    message = str(exc_info.value)
    assert "ADMIN_FULL_NAME" in message
    assert ADMIN_PASSWORD not in message
