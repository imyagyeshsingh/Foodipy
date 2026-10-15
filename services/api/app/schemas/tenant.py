import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict
from services.api.app.models.tenant import MemberRole, RestaurantStatus


class RestaurantBase(BaseModel):
    name: str
    slug: str
    currency: str = "INR"


class RestaurantCreate(RestaurantBase):
    pass


class RestaurantResponse(RestaurantBase):
    id: uuid.UUID
    status: RestaurantStatus
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MemberResponse(BaseModel):
    id: uuid.UUID
    user_id: str
    role: MemberRole
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class RestaurantMeResponse(BaseModel):
    restaurant: RestaurantResponse
    role: MemberRole
    user_id: str
