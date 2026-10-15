import enum
import secrets
import uuid
from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy import Boolean, DateTime, Enum as SQLEnum, ForeignKey, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from services.api.app.db.base import Base, TimestampMixin, UUIDMixin


class TableSessionStatus(str, enum.Enum):
    ACTIVE = "ACTIVE"
    CLOSED = "CLOSED"


def generate_qr_token() -> str:
    """Generate a cryptographically unguessable URL-safe token for table QR codes."""
    return secrets.token_urlsafe(16)


class RestaurantTable(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "restaurant_tables"

    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    table_number: Mapped[str] = mapped_column(String(50), nullable=False)
    qr_token: Mapped[str] = mapped_column(
        String(64),
        unique=True,
        index=True,
        default=generate_qr_token,
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    restaurant = relationship("Restaurant", back_populates="tables")
    sessions: Mapped[List["TableSession"]] = relationship(
        "TableSession", back_populates="table", cascade="all, delete-orphan"
    )

    __table_args__ = (
        UniqueConstraint("restaurant_id", "table_number", name="uq_restaurant_table_number"),
    )


class TableSession(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "table_sessions"

    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    table_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("restaurant_tables.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    session_token: Mapped[str] = mapped_column(
        String(64),
        unique=True,
        index=True,
        default=generate_qr_token,
        nullable=False,
    )
    status: Mapped[TableSessionStatus] = mapped_column(
        SQLEnum(TableSessionStatus, name="table_session_status_enum"),
        default=TableSessionStatus.ACTIVE,
        nullable=False,
    )
    opened_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    closed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    table: Mapped["RestaurantTable"] = relationship("RestaurantTable", back_populates="sessions")
