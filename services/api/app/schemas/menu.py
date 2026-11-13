import uuid
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field
from services.api.app.models.menu import AssetType, VideoPlatform


# --- Category Schemas ---
class CategoryBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    display_order: int = 0
    is_active: bool = True
    image_url: Optional[str] = None


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    display_order: Optional[int] = None
    is_active: Optional[bool] = None
    image_url: Optional[str] = None


class CategoryResponse(CategoryBase):
    id: uuid.UUID
    restaurant_id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Asset & Video Schemas ---
class AssetCreate(BaseModel):
    asset_type: AssetType
    provider_url: str = Field(..., min_length=5, max_length=1024)
    file_size_bytes: Optional[int] = None
    asset_metadata: Optional[dict] = Field(default_factory=dict)


class AssetResponse(BaseModel):
    id: uuid.UUID
    asset_type: AssetType
    provider_url: str
    file_size_bytes: Optional[int] = None
    asset_metadata: Optional[dict] = None

    model_config = ConfigDict(from_attributes=True)


class VideoCreate(BaseModel):
    source_url: str = Field(..., min_length=5, max_length=1024)


class VideoResponse(BaseModel):
    id: uuid.UUID
    platform: VideoPlatform
    source_url: str
    embed_id: str
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


# --- Variant & Addon Schemas ---
class VariantCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    price_delta_minor: int = 0
    is_default: bool = False


class VariantResponse(VariantCreate):
    id: uuid.UUID
    model_config = ConfigDict(from_attributes=True)


class AddonCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    price_minor: int = Field(..., ge=0)
    is_active: bool = True


class AddonResponse(AddonCreate):
    id: uuid.UUID
    model_config = ConfigDict(from_attributes=True)


# --- Menu Item Schemas ---
class MenuItemBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: Optional[str] = None
    price_minor: int = Field(..., ge=0, description="Price in integer minor units (e.g. 35000 for ₹350.00)")
    currency: str = "INR"
    is_available: bool = True
    prep_time_minutes: int = Field(15, ge=1, le=180)
    dietary_flags: Optional[List[str]] = Field(default_factory=list)


class MenuItemCreate(MenuItemBase):
    category_id: uuid.UUID
    variants: Optional[List[VariantCreate]] = Field(default_factory=list)
    addons: Optional[List[AddonCreate]] = Field(default_factory=list)
    initial_photo_url: Optional[str] = None
    initial_3d_model_url: Optional[str] = None
    initial_video_url: Optional[str] = None


class MenuItemUpdate(BaseModel):
    category_id: Optional[uuid.UUID] = None
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    description: Optional[str] = None
    price_minor: Optional[int] = Field(None, ge=0)
    currency: Optional[str] = None
    is_available: Optional[bool] = None
    prep_time_minutes: Optional[int] = Field(None, ge=1, le=180)
    dietary_flags: Optional[List[str]] = None


class MenuItemResponse(MenuItemBase):
    id: uuid.UUID
    restaurant_id: uuid.UUID
    category_id: uuid.UUID
    assets: List[AssetResponse] = Field(default_factory=list)
    videos: List[VideoResponse] = Field(default_factory=list)
    variants: List[VariantResponse] = Field(default_factory=list)
    addons: List[AddonResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Public Customer Menu Response ---
class PublicMenuItem(BaseModel):
    id: uuid.UUID
    name: str
    description: Optional[str] = None
    price_minor: int
    currency: str
    formatted_price: str
    is_available: bool
    prep_time_minutes: int
    dietary_flags: List[str] = Field(default_factory=list)
    image_url: Optional[str] = None
    model_3d_url: Optional[str] = None
    video: Optional[VideoResponse] = None
    variants: List[VariantResponse] = Field(default_factory=list)
    addons: List[AddonResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class PublicCategoryWithItems(BaseModel):
    id: uuid.UUID
    name: str
    display_order: int
    image_url: Optional[str] = None
    items: List[PublicMenuItem] = Field(default_factory=list)


from services.api.app.schemas.tenant import PromoBanner


class PublicMenuResponse(BaseModel):
    restaurant_id: uuid.UUID
    restaurant_name: str
    restaurant_slug: str
    currency: str
    categories: List[PublicCategoryWithItems] = Field(default_factory=list)
    banners: List[PromoBanner] = Field(default_factory=list)

