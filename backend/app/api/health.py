from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import Engine
from sqlalchemy.exc import SQLAlchemyError

from app.api.dependencies import get_engine
from app.db.engine import check_database_connection
from app.schemas.health import DatabaseHealthResponse, HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Application liveness check")
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@router.get(
    "/health/db",
    response_model=DatabaseHealthResponse,
    summary="PostgreSQL connectivity check",
    responses={503: {"description": "PostgreSQL is unreachable"}},
)
def database_health(engine: Annotated[Engine, Depends(get_engine)]) -> DatabaseHealthResponse:
    try:
        check_database_connection(engine)
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="Database connection failed") from exc

    return DatabaseHealthResponse(database="ok")
