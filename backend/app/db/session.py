from sqlalchemy import Engine
from sqlalchemy.orm import Session, sessionmaker


def create_session_factory(engine: Engine) -> sessionmaker[Session]:
    """Create a session factory without opening a connection."""
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
