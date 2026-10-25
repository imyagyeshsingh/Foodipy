import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field
from services.api.app.schemas.menu import PublicMenuResponse


class TableCreate(BaseModel):
    table_number: str = Field(..., min_length=1, max_length=50, description="Display name e.g. Table 1, Terrace 4")


class TableUpdate(BaseModel):
    table_number: Optional[str] = Field(None, min_length=1, max_length=50)
    is_active: Optional[bool] = None
    cycle_qr_token: Optional[bool] = Field(False, description="Regenerate the QR token to invalidate printed/old QR")


class TableResponse(BaseModel):
    id: uuid.UUID
    restaurant_id: uuid.UUID
    table_number: str
    qr_token: str
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TablePublicContext(BaseModel):
    restaurant_id: uuid.UUID
    restaurant_name: str
    restaurant_slug: str
    currency: str
    table_id: uuid.UUID
    table_number: str
    qr_token: str
    menu: Optional[PublicMenuResponse] = None
