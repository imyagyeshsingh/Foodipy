from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from services.api.app.core.config import settings
from services.api.app.core.logging import logger
from services.api.app.db.session import get_db
from services.api.app.schemas.health import HealthResponse, ReadinessResponse

router = APIRouter()


@router.get("/health", response_model=HealthResponse, tags=["System"])
async def liveness_check():
    """Process liveness probe."""
    return HealthResponse(
        status="ok",
        app_name=settings.APP_NAME,
        environment=settings.ENVIRONMENT,
    )


@router.get("/ready", response_model=ReadinessResponse, tags=["System"])
async def readiness_check(db: AsyncSession = Depends(get_db)):
    """Dependency readiness probe testing database connection without leaking sensitive details."""
    try:
        await db.execute(text("SELECT 1"))
        return ReadinessResponse(status="ready", database="connected")
    except Exception as exc:
        logger.error(f"Readiness database check failed: {exc}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=ReadinessResponse(
                status="unhealthy",
                database="disconnected",
                error="Database connection failed",
            ).model_dump(),
        )
