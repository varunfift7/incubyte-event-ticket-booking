from collections.abc import Mapping

import pytest
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.cli import create_admin


class _DummySettings:
    database_url = "postgresql+psycopg://unused:unused@127.0.0.1:1/unused"


class _DummyEngine:
    def dispose(self) -> None:
        pass


class _DummySession:
    def close(self) -> None:
        pass


def test_main_reports_database_failure_without_exposing_details(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    def failing_create(session: Session, environ: Mapping[str, str]):
        raise SQLAlchemyError("password=super-secret-connection-detail")

    monkeypatch.setattr(create_admin, "DatabaseSettings", _DummySettings)
    monkeypatch.setattr(create_admin, "create_database_engine", lambda url: _DummyEngine())
    monkeypatch.setattr(
        create_admin,
        "create_session_factory",
        lambda engine: lambda: _DummySession(),
    )
    monkeypatch.setattr(create_admin, "create_admin_from_environment", failing_create)

    exit_code = create_admin.main()

    captured = capsys.readouterr()
    assert exit_code == 1
    assert "database operation failed" in captured.err
    assert "super-secret-connection-detail" not in captured.err
    assert "postgresql+psycopg" not in captured.err
