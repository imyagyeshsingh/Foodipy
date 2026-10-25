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


class CafeKeyLoginRequest(BaseModel):
    slug: str
    access_pin: str


class CafeRegisterRequest(BaseModel):
    name: str
    slug: str
    currency: str = "INR"
    access_pin: str


class CafeLoginResponse(BaseModel):
    restaurant: RestaurantResponse
    user_id: str
    role: MemberRole
    access_pin: str
    token: str


class PromoBanner(BaseModel):
    id: str
    title: str
    subtitle: Optional[str] = None
    badge: Optional[str] = None
    code: Optional[str] = None
    image_url: Optional[str] = None
    bg_gradient: Optional[str] = None
    target_category: Optional[str] = None
    is_active: bool = True


class PromoBannerCreate(BaseModel):
    title: str
    subtitle: Optional[str] = None
    badge: Optional[str] = None
    code: Optional[str] = None
    image_url: Optional[str] = None
    bg_gradient: Optional[str] = None
    target_category: Optional[str] = None
    is_active: bool = True


class PromoBannerUpdate(BaseModel):
    title: Optional[str] = None
    subtitle: Optional[str] = None
    badge: Optional[str] = None
    code: Optional[str] = None
    image_url: Optional[str] = None
    bg_gradient: Optional[str] = None
    target_category: Optional[str] = None
    is_active: Optional[bool] = None

