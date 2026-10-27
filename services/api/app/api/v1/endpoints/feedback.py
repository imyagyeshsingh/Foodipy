import time
import uuid
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from services.api.app.core.security import get_tenant_context, TenantContext
from services.api.app.db.session import get_db
from services.api.app.schemas.feedback import (
    FlagReviewRequest,
    ItemAggregateFeedbackResponse,
    ItemReactionResponse,
    ItemReviewResponse,
    OrderFeedbackStatusResponse,
    ReactionCreateOrUpdateRequest,
    ReviewCreateOrUpdateRequest,
)
from services.api.app.services.feedback_service import (
    flag_review as service_flag_review,
    get_item_aggregate_feedback as service_get_item_aggregate_feedback,
    get_order_feedback_status as service_get_order_feedback_status,
    get_restaurant_reviews as service_get_restaurant_reviews,
    submit_or_update_reaction as service_submit_or_update_reaction,
    submit_or_update_review as service_submit_or_update_review,
)

router = APIRouter(tags=["Item Feedback, Ratings & Reactions"])

# Rate limiting tracker for public diner feedback submissions: order_token -> list of timestamps
_FEEDBACK_RATE_LIMITS: dict[str, list[float]] = {}
MAX_FEEDBACK_PER_WINDOW = 12
FEEDBACK_WINDOW_SECONDS = 30.0


def check_feedback_rate_limit(order_token: str) -> None:
    now = time.time()
    expired = [k for k, v in _FEEDBACK_RATE_LIMITS.items() if not v or (now - v[-1] > FEEDBACK_WINDOW_SECONDS)]
    for k in expired:
        _FEEDBACK_RATE_LIMITS.pop(k, None)

    attempts = [t for t in _FEEDBACK_RATE_LIMITS.get(order_token, []) if now - t < FEEDBACK_WINDOW_SECONDS]
    if len(attempts) >= MAX_FEEDBACK_PER_WINDOW:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many feedback submissions. Please wait a moment.",
        )
    attempts.append(now)
    _FEEDBACK_RATE_LIMITS[order_token] = attempts


# --- Public Diner Feedback Endpoints ---

@router.post(
    "/public/orders/{public_order_token}/items/{order_item_id}/review",
    status_code=status.HTTP_200_OK,
)
async def submit_or_update_order_item_review(
    public_order_token: str,
    order_item_id: uuid.UUID,
    payload: ReviewCreateOrUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """
    Submit or update a star rating (1–5) and optional review text for a served item.
    Enforces eligibility: Order must have reached SERVED or COMPLETED.
    Broadcasts ITEM_FEEDBACK_UPDATED via WebSocket in real-time.
    """
    check_feedback_rate_limit(public_order_token)
    return await service_submit_or_update_review(
        db=db,
        public_order_token=public_order_token,
        order_item_id=order_item_id,
        rating=payload.rating,
        review_text=payload.review_text,
    )


@router.post(
    "/public/orders/{public_order_token}/items/{order_item_id}/reaction",
    status_code=status.HTTP_200_OK,
)
async def submit_or_update_order_item_reaction(
    public_order_token: str,
    order_item_id: uuid.UUID,
    payload: ReactionCreateOrUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """
    Submit or update an emoji reaction (LOVE, TASTY, LIKE, AVERAGE, DISLIKE).
    Enforces uniqueness per order item: updates choice without vote inflation.
    Broadcasts ITEM_FEEDBACK_UPDATED via WebSocket in real-time.
    """
    check_feedback_rate_limit(public_order_token)
    return await service_submit_or_update_reaction(
        db=db,
        public_order_token=public_order_token,
        order_item_id=order_item_id,
        reaction=payload.reaction,
    )


@router.get(
    "/public/orders/{public_order_token}/feedback",
    response_model=OrderFeedbackStatusResponse,
)
async def get_order_feedback_status(
    public_order_token: str,
    db: AsyncSession = Depends(get_db),
) -> OrderFeedbackStatusResponse:
    """
    Check eligibility and fetch current feedback submission state for all items in an order.
    """
    return await service_get_order_feedback_status(
        db=db,
        public_order_token=public_order_token,
    )


@router.get(
    "/public/menu-items/{item_id}/feedback",
    response_model=ItemAggregateFeedbackResponse,
)
async def get_menu_item_aggregate_feedback(
    item_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> ItemAggregateFeedbackResponse:
    """
    Get live aggregate star rating, review count, rating breakdown, and reaction tallies.
    """
    return await service_get_item_aggregate_feedback(
        db=db,
        menu_item_id=item_id,
    )


# --- Restaurant Staff Moderation Endpoints ---

@router.get(
    "/restaurant/reviews",
    response_model=List[ItemReviewResponse],
)
async def list_restaurant_reviews(
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
) -> List[ItemReviewResponse]:
    """
    Retrieve recent reviews for restaurant owner/staff management.
    """
    return await service_get_restaurant_reviews(
        db=db,
        restaurant_id=tenant.restaurant_id,
    )


@router.patch(
    "/restaurant/reviews/{review_id}/flag",
    response_model=ItemReviewResponse,
)
async def moderate_review_flag(
    review_id: uuid.UUID,
    payload: FlagReviewRequest,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
) -> ItemReviewResponse:
    """
    Moderate review: Flag or unflag inappropriate customer review text.
    Hides review text in public displays while preserving mathematical rating integrity.
    """
    return await service_flag_review(
        db=db,
        restaurant_id=tenant.restaurant_id,
        review_id=review_id,
        is_flagged=payload.is_flagged,
    )
