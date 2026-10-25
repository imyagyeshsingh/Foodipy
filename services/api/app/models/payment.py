import enum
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
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from services.api.app.db.base import Base, UUIDMixin, TimestampMixin


class PaymentMethod(str, enum.Enum):
    CASH = "CASH"
    UPI_DIRECT = "UPI_DIRECT"
    CARD_TERMINAL = "CARD_TERMINAL"
    OTHER = "OTHER"


class PaymentRecordStatus(str, enum.Enum):
    PAID = "PAID"
    VOIDED = "VOIDED"


class PaymentAuditAction(str, enum.Enum):
    RECORDED = "RECORDED"
    CORRECTED = "CORRECTED"
    VOIDED = "VOIDED"


class Payment(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "payments"

    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    order_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    amount_minor: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )
    currency: Mapped[str] = mapped_column(
        String(3),
        nullable=False,
        default="INR",
    )
    method: Mapped[PaymentMethod] = mapped_column(
        SQLEnum(PaymentMethod, name="paymentmethod"),
        nullable=False,
        default=PaymentMethod.CASH,
    )
    status: Mapped[PaymentRecordStatus] = mapped_column(
        SQLEnum(PaymentRecordStatus, name="paymentrecordstatus"),
        nullable=False,
        default=PaymentRecordStatus.PAID,
        index=True,
    )
    recorded_by: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )
    paid_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    notes: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
    )

    # Relationships
    order = relationship("Order", back_populates="payments")
    restaurant = relationship("Restaurant")
    audit_events: Mapped[List["PaymentAuditEvent"]] = relationship(
        "PaymentAuditEvent",
        back_populates="payment",
        cascade="all, delete-orphan",
        order_by="PaymentAuditEvent.timestamp.asc()",
    )

    __table_args__ = (
        Index("idx_payments_restaurant_order", "restaurant_id", "order_id"),
        Index("idx_payments_order_status", "order_id", "status"),
    )


class PaymentAuditEvent(Base, UUIDMixin):
    __tablename__ = "payment_audit_events"

    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    order_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    payment_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("payments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    actor_id: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )
    action: Mapped[PaymentAuditAction] = mapped_column(
        SQLEnum(PaymentAuditAction, name="paymentauditaction"),
        nullable=False,
    )
    before_state: Mapped[Dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
        default=dict,
    )
    after_state: Mapped[Dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
        default=dict,
    )
    reason: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
    )
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
        index=True,
    )

    # Relationships
    payment = relationship("Payment", back_populates="audit_events")
    order = relationship("Order", back_populates="payment_audit_events")

    __table_args__ = (
        Index("idx_payment_audit_order", "order_id", "timestamp"),
    )
