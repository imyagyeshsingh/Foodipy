from typing import Optional
from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    app_name: str
    environment: str
    version: str = "1.0.0"


class ReadinessResponse(BaseModel):
    status: str
    database: str
    error: Optional[str] = None
