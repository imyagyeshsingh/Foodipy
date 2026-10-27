import html
import uuid
from datetime import datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

from services.api.app.models.feedback import ReactionType


class ReviewCreateOrUpdateRequest(BaseModel):
    rating: int = Field(ge=1, le=5, description="Star rating from 1 to 5")
    review_text: Optional[str] = Field(None, max_length=1000, description="Optional customer review text")

    @field_validator("review_text", mode="after")
    @classmethod
    def clean_review_text(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        clean = "".join(ch for ch in v if ch in ("\n", "\t") or (ord(ch) >= 32 and ord(ch) != 127))
        clean = html.escape(clean.strip())
        return clean if clean else None


class ReactionCreateOrUpdateRequest(BaseModel):
    reaction: ReactionType = Field(description="Emoji reaction: LOVE, TASTY, LIKE, AVERAGE, DISLIKE")


class ItemReviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    menu_item_id: uuid.UUID
    order_id: uuid.UUID
    order_item_id: uuid.UUID
    rating: int
    review_text: Optional[str] = None
    is_flagged: bool = False
    created_at: datetime
    updated_at: datetime


class ItemReactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    menu_item_id: uuid.UUID
    order_id: uuid.UUID
    order_item_id: uuid.UUID
    reaction: ReactionType
    created_at: datetime
    updated_at: datetime


class ItemAggregateFeedbackResponse(BaseModel):
    menu_item_id: uuid.UUID
    average_rating: float = Field(0.0, description="Average rating score (0.0 - 5.0)")
    review_count: int = 0
    rating_breakdown: Dict[int, int] = Field(
        default_factory=lambda: {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}
    )
    reaction_counts: Dict[str, int] = Field(
        default_factory=lambda: {
            "LOVE": 0,
            "TASTY": 0,
            "LIKE": 0,
            "AVERAGE": 0,
            "DISLIKE": 0,
        }
    )
    recent_reviews: List[ItemReviewResponse] = Field(default_factory=list)


class OrderItemFeedbackState(BaseModel):
    order_item_id: uuid.UUID
    menu_item_id: uuid.UUID
    item_name: str
    review: Optional[ItemReviewResponse] = None
    reaction: Optional[ItemReactionResponse] = None


class OrderFeedbackStatusResponse(BaseModel):
    order_id: uuid.UUID
    public_order_token: str
    order_status: str
    is_eligible: bool
    items: List[OrderItemFeedbackState] = Field(default_factory=list)


class FlagReviewRequest(BaseModel):
    is_flagged: bool = True
    reason: Optional[str] = None
