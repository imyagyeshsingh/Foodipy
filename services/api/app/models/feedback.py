import enum
import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    Text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from services.api.app.db.base import Base


class ReactionType(str, enum.Enum):
    LOVE = "LOVE"
    TASTY = "TASTY"
    LIKE = "LIKE"
    AVERAGE = "AVERAGE"
    DISLIKE = "DISLIKE"


class ItemReview(Base):
    """
    Authoritative customer ratings (1–5 stars) and review text for served order items.
    Fraud prevention:
    - Only items in SERVED / COMPLETED orders are eligible.
    - order_item_id is unique: 1 review per ordered item (diner can update their existing review).
    """
    __tablename__ = "item_reviews"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    menu_item_id = Column(
        UUID(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    order_id = Column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    order_item_id = Column(
        UUID(as_uuid=True),
        ForeignKey("order_items.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )

    rating = Column(Integer, nullable=False)  # 1 to 5
    review_text = Column(Text, nullable=True)
    is_flagged = Column(Boolean, default=False, nullable=False)  # Owner moderation hides text without falsifying math

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    restaurant = relationship("Restaurant")
    menu_item = relationship("MenuItem")
    order = relationship("Order")
    order_item = relationship("OrderItem")


class ItemReaction(Base):
    """
    Customer emoji reactions for served order items.
    Fraud prevention:
    - Only items in SERVED / COMPLETED orders are eligible.
    - order_item_id is unique: diner clicking another emoji replaces their choice without vote inflation.
    """
    __tablename__ = "item_reactions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    menu_item_id = Column(
        UUID(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    order_id = Column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    order_item_id = Column(
        UUID(as_uuid=True),
        ForeignKey("order_items.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )

    reaction = Column(
        Enum(ReactionType, name="reactiontype", native_enum=True),
        nullable=False,
    )

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    restaurant = relationship("Restaurant")
    menu_item = relationship("MenuItem")
    order = relationship("Order")
    order_item = relationship("OrderItem")
