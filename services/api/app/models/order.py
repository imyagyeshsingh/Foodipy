import enum
import secrets
import uuid
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

from sqlalchemy import (
    String,
    Integer,
    ForeignKey,
    Enum as SQLEnum,
    JSON,
    DateTime,
    Index,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from services.api.app.db.base import Base, UUIDMixin, TimestampMixin


class OrderSource(str, enum.Enum):
    QR = "QR"
    WAITER = "WAITER"
    COUNTER = "COUNTER"


class OrderStatus(str, enum.Enum):
    NEW = "NEW"
    ACCEPTED = "ACCEPTED"
    PREPARING = "PREPARING"
    READY = "READY"
    SERVED = "SERVED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class PaymentStatus(str, enum.Enum):
    UNPAID = "UNPAID"
    PARTIALLY_PAID = "PARTIALLY_PAID"
    PAID = "PAID"
    REFUNDED = "REFUNDED"


def generate_public_order_token() -> str:
    """Generate a cryptographic unguessable token for diner order live tracking."""
    return secrets.token_urlsafe(16)


class Order(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "orders"

    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    table_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("restaurant_tables.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    order_code: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        index=True,
    )
    public_order_token: Mapped[str] = mapped_column(
        String(64),
        unique=True,
        nullable=False,
        default=generate_public_order_token,
        index=True,
    )
    source: Mapped[OrderSource] = mapped_column(
        SQLEnum(OrderSource, name="ordersource"),
        nullable=False,
        default=OrderSource.QR,
    )
    status: Mapped[OrderStatus] = mapped_column(
        SQLEnum(OrderStatus, name="orderstatus"),
        nullable=False,
        default=OrderStatus.NEW,
        index=True,
    )
    payment_status: Mapped[PaymentStatus] = mapped_column(
        SQLEnum(PaymentStatus, name="paymentstatus"),
        nullable=False,
        default=PaymentStatus.UNPAID,
        index=True,
    )
    currency: Mapped[str] = mapped_column(
        String(3),
        nullable=False,
        default="INR",
    )
    subtotal_minor: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )
    tax_minor: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )
    total_minor: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )
    idempotency_key: Mapped[Optional[str]] = mapped_column(
        String(128),
        nullable=True,
        index=True,
    )
    special_instructions: Mapped[Optional[str]] = mapped_column(
        String(500),
        nullable=True,
    )
    customer_name: Mapped[Optional[str]] = mapped_column(
        String(100),
        nullable=True,
    )
    customer_phone: Mapped[Optional[str]] = mapped_column(
        String(20),
        nullable=True,
    )

    # Relationships
    restaurant = relationship("Restaurant")
    table = relationship("RestaurantTable")
    items: Mapped[List["OrderItem"]] = relationship(
        "OrderItem",
        back_populates="order",
        cascade="all, delete-orphan",
        order_by="OrderItem.created_at.asc()",
    )
    status_history: Mapped[List["OrderStatusHistory"]] = relationship(
        "OrderStatusHistory",
        back_populates="order",
        cascade="all, delete-orphan",
        order_by="OrderStatusHistory.timestamp.asc()",
    )
    payments = relationship(
        "Payment",
        back_populates="order",
        cascade="all, delete-orphan",
        order_by="Payment.created_at.desc()",
    )
    payment_audit_events = relationship(
        "PaymentAuditEvent",
        back_populates="order",
        cascade="all, delete-orphan",
        order_by="PaymentAuditEvent.timestamp.desc()",
    )

    __table_args__ = (
        Index("idx_orders_tenant_status", "restaurant_id", "status"),
        Index("idx_orders_tenant_idempotency", "restaurant_id", "idempotency_key"),
    )


class OrderItem(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "order_items"

    order_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    menu_item_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="SET NULL"),
        nullable=True,
    )
    item_name_snapshot: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    unit_price_snapshot_minor: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )
    quantity: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=1,
    )
    options_snapshot: Mapped[Dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
        default=dict,
    )
    line_total_minor: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )
    special_instructions: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
    )

    order: Mapped["Order"] = relationship("Order", back_populates="items")
    menu_item = relationship("MenuItem")


class OrderStatusHistory(Base, UUIDMixin):
    __tablename__ = "order_status_history"

    order_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    prior_status: Mapped[Optional[str]] = mapped_column(
        String(32),
        nullable=True,
    )
    new_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
    )
    changed_by: Mapped[Optional[str]] = mapped_column(
        String(100),
        nullable=True,
    )
    reason: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
    )
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    order: Mapped["Order"] = relationship("Order", back_populates="status_history")
