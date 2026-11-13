import enum
import uuid
from typing import List, Optional
from sqlalchemy import Boolean, Enum as SQLEnum, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from services.api.app.db.base import Base, TimestampMixin, UUIDMixin


class AssetType(str, enum.Enum):
    IMAGE = "IMAGE"
    MODEL_3D = "MODEL_3D"


class VideoPlatform(str, enum.Enum):
    INSTAGRAM_REEL = "INSTAGRAM_REEL"
    YOUTUBE_VIDEO = "YOUTUBE_VIDEO"
    YOUTUBE_SHORTS = "YOUTUBE_SHORTS"


class MenuCategory(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "menu_categories"

    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    restaurant = relationship("Restaurant")
    items: Mapped[List["MenuItem"]] = relationship(
        "MenuItem", back_populates="category", cascade="all, delete-orphan", order_by="MenuItem.name"
    )


class MenuItem(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "menu_items"

    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    category_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("menu_categories.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Price stored in minor units (e.g. paise / cents) to prevent floating-point rounding bugs
    price_minor: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)

    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    prep_time_minutes: Mapped[int] = mapped_column(Integer, default=15, nullable=False)
    dietary_flags: Mapped[Optional[list]] = mapped_column(JSONB, default=list, nullable=True)

    # Relationships
    category: Mapped["MenuCategory"] = relationship("MenuCategory", back_populates="items")
    assets: Mapped[List["MenuItemAsset"]] = relationship(
        "MenuItemAsset", back_populates="menu_item", cascade="all, delete-orphan"
    )
    videos: Mapped[List["MenuItemVideo"]] = relationship(
        "MenuItemVideo", back_populates="menu_item", cascade="all, delete-orphan"
    )
    variants: Mapped[List["MenuItemVariant"]] = relationship(
        "MenuItemVariant", back_populates="menu_item", cascade="all, delete-orphan"
    )
    addons: Mapped[List["MenuItemAddon"]] = relationship(
        "MenuItemAddon", back_populates="menu_item", cascade="all, delete-orphan"
    )


class MenuItemAsset(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "menu_item_assets"

    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    menu_item_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    asset_type: Mapped[AssetType] = mapped_column(
        SQLEnum(AssetType, name="asset_type_enum"),
        nullable=False,
    )
    provider_url: Mapped[str] = mapped_column(String(1024), nullable=False)
    file_size_bytes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    asset_metadata: Mapped[Optional[dict]] = mapped_column(JSONB, default=dict, nullable=True)

    menu_item: Mapped["MenuItem"] = relationship("MenuItem", back_populates="assets")


class MenuItemVideo(Base, UUIDMixin, TimestampMixin):
    """
    Preparation videos linked from existing restaurant Instagram (Reels) or YouTube (Shorts/Videos).
    No raw video upload required; streams on-demand via responsive social embeds.
    """
    __tablename__ = "menu_item_videos"

    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    menu_item_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    platform: Mapped[VideoPlatform] = mapped_column(
        SQLEnum(VideoPlatform, name="video_platform_enum"),
        nullable=False,
    )
    source_url: Mapped[str] = mapped_column(String(1024), nullable=False)
    embed_id: Mapped[str] = mapped_column(String(128), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    menu_item: Mapped["MenuItem"] = relationship("MenuItem", back_populates="videos")


class MenuItemVariant(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "menu_item_variants"

    menu_item_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(80), nullable=False)  # e.g. "Small", "Regular", "Large"
    price_delta_minor: Mapped[int] = mapped_column(Integer, default=0, nullable=False)  # added/subtracted price
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    menu_item: Mapped["MenuItem"] = relationship("MenuItem", back_populates="variants")


class MenuItemAddon(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "menu_item_addons"

    menu_item_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(80), nullable=False)  # e.g. "Extra Truffle Oil", "Oat Milk"
    price_minor: Mapped[int] = mapped_column(Integer, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    menu_item: Mapped["MenuItem"] = relationship("MenuItem", back_populates="addons")
