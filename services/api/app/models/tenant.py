import enum
from typing import List, Optional
from sqlalchemy import Enum as SQLEnum, ForeignKey, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from services.api.app.db.base import Base, TimestampMixin, UUIDMixin


class RestaurantStatus(str, enum.Enum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"
    SUSPENDED = "SUSPENDED"


class MemberRole(str, enum.Enum):
    OWNER = "OWNER"
    MANAGER = "MANAGER"
    STAFF = "STAFF"


class Restaurant(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "restaurants"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    status: Mapped[RestaurantStatus] = mapped_column(
        SQLEnum(RestaurantStatus, name="restaurant_status_enum"),
        default=RestaurantStatus.ACTIVE,
        nullable=False,
    )
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    settings: Mapped[Optional[dict]] = mapped_column(JSONB, default=dict, nullable=True)

    # Relationships
    members: Mapped[List["RestaurantMember"]] = relationship(
        "RestaurantMember", back_populates="restaurant", cascade="all, delete-orphan"
    )
    tables: Mapped[List["RestaurantTable"]] = relationship(
        "RestaurantTable", back_populates="restaurant", cascade="all, delete-orphan"
    )


class RestaurantMember(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "restaurant_members"

    restaurant_id: Mapped[str] = mapped_column(
        ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    role: Mapped[MemberRole] = mapped_column(
        SQLEnum(MemberRole, name="member_role_enum"),
        default=MemberRole.STAFF,
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(default=True, nullable=False)

    restaurant: Mapped["Restaurant"] = relationship("Restaurant", back_populates="members")

    __table_args__ = (
        UniqueConstraint("restaurant_id", "user_id", name="uq_restaurant_user"),
    )
