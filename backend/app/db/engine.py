from sqlalchemy import Engine, create_engine, text


def create_database_engine(database_url: str) -> Engine:
    """Create a SQLAlchemy engine without opening a connection yet."""
    return create_engine(database_url, pool_pre_ping=True)


def check_database_connection(engine: Engine) -> None:
    """Run a minimal query to verify that PostgreSQL is reachable."""
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
