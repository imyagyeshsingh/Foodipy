import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from services.api.app.models.feedback import ItemReaction, ItemReview, ReactionType
from services.api.app.models.menu import MenuItem
from services.api.app.models.order import Order, OrderItem, OrderStatus
from services.api.app.schemas.feedback import (
    ItemAggregateFeedbackResponse,
    ItemReactionResponse,
    ItemReviewResponse,
    OrderFeedbackStatusResponse,
    OrderItemFeedbackState,
)
from services.api.app.websocket.manager import ws_manager

_FEEDBACK_CACHE: Dict[uuid.UUID, Tuple[float, ItemAggregateFeedbackResponse]] = {}
_FEEDBACK_CACHE_TTL = 60.0  # 60s in-memory cache to prevent N+1 query storms

def invalidate_item_feedback_cache(menu_item_id: uuid.UUID):
    _FEEDBACK_CACHE.pop(menu_item_id, None)


async def get_item_aggregate_feedback(
    db: AsyncSession,
    menu_item_id: uuid.UUID,
    restaurant_id: Optional[uuid.UUID] = None,
) -> ItemAggregateFeedbackResponse:
    """
    Compute real-time aggregate rating and emoji reaction tallies for a menu item.
    Cached in-memory to prevent N+1 remote query stampedes.
    """
    now = time.time()
    if not restaurant_id and menu_item_id in _FEEDBACK_CACHE:
        cached_time, cached_res = _FEEDBACK_CACHE[menu_item_id]
        if now - cached_time < _FEEDBACK_CACHE_TTL:
            return cached_res

    # 1. Rating Aggregates
    reviews_query = select(ItemReview).where(ItemReview.menu_item_id == menu_item_id)
    if restaurant_id:
        reviews_query = reviews_query.where(ItemReview.restaurant_id == restaurant_id)
    
    reviews_res = await db.execute(reviews_query)
    all_reviews = reviews_res.scalars().all()

    total_reviews = len(all_reviews)
    breakdown = {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}
    sum_ratings = 0
    for r in all_reviews:
        sum_ratings += r.rating
        if r.rating in breakdown:
            breakdown[r.rating] += 1

    avg_rating = round(sum_ratings / total_reviews, 1) if total_reviews > 0 else 0.0

    # 2. Reaction Aggregates
    reactions_query = select(ItemReaction).where(ItemReaction.menu_item_id == menu_item_id)
    if restaurant_id:
        reactions_query = reactions_query.where(ItemReaction.restaurant_id == restaurant_id)
    
    reactions_res = await db.execute(reactions_query)
    all_reactions = reactions_res.scalars().all()

    reaction_counts = {
        "LOVE": 0,
        "TASTY": 0,
        "LIKE": 0,
        "AVERAGE": 0,
        "DISLIKE": 0,
    }
    for rx in all_reactions:
        rx_val = rx.reaction.value if hasattr(rx.reaction, "value") else str(rx.reaction)
        if rx_val in reaction_counts:
            reaction_counts[rx_val] += 1

    # 3. Recent unflagged reviews (up to 10)
    recent_reviews = [
        ItemReviewResponse.model_validate(r)
        for r in sorted(all_reviews, key=lambda x: x.created_at, reverse=True)
        if not r.is_flagged
    ][:10]

    res = ItemAggregateFeedbackResponse(
        menu_item_id=menu_item_id,
        average_rating=avg_rating,
        review_count=total_reviews,
        rating_breakdown=breakdown,
        reaction_counts=reaction_counts,
        recent_reviews=recent_reviews,
    )
    if not restaurant_id:
        _FEEDBACK_CACHE[menu_item_id] = (now, res)
    return res


async def submit_or_update_review(
    db: AsyncSession,
    public_order_token: str,
    order_item_id: uuid.UUID,
    rating: int,
    review_text: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Submit or update star rating and optional customer review.
    Enforces that orders must have reached SERVED or COMPLETED.
    """
    # 1. Fetch order with items
    query = (
        select(Order)
        .where(Order.public_order_token == public_order_token)
        .options(selectinload(Order.items))
    )
    result = await db.execute(query)
    order = result.scalar_one_or_none()

    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    # 2. Eligibility verification: Must be SERVED or COMPLETED
    if order.status not in (OrderStatus.SERVED, OrderStatus.COMPLETED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Diner reviews can only be submitted after dishes have been served (Current status: {order.status.value})",
        )

    # 3. Validate order item belongs to this order
    target_item: Optional[OrderItem] = None
    for it in order.items:
        if it.id == order_item_id:
            target_item = it
            break

    if not target_item or not target_item.menu_item_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order item not found in this order",
        )

    # 4. Check for existing review (Unique per order_item_id)
    review_query = select(ItemReview).where(ItemReview.order_item_id == order_item_id)
    rev_res = await db.execute(review_query)
    review = rev_res.scalar_one_or_none()

    now = datetime.now(timezone.utc)
    if review:
        review.rating = rating
        review.review_text = review_text.strip() if review_text else None
        review.updated_at = now
    else:
        review = ItemReview(
            restaurant_id=order.restaurant_id,
            menu_item_id=target_item.menu_item_id,
            order_id=order.id,
            order_item_id=order_item_id,
            rating=rating,
            review_text=review_text.strip() if review_text else None,
            is_flagged=False,
            created_at=now,
            updated_at=now,
        )
        db.add(review)

    await db.commit()
    await db.refresh(review)
    invalidate_item_feedback_cache(target_item.menu_item_id)

    # 5. Compute new aggregates
    aggregate = await get_item_aggregate_feedback(
        db, target_item.menu_item_id, order.restaurant_id
    )

    # 6. Broadcast real-time update
    broadcast_payload = {
        "menu_item_id": str(target_item.menu_item_id),
        "order_item_id": str(order_item_id),
        "aggregate": aggregate.model_dump(mode="json"),
        "review": ItemReviewResponse.model_validate(review).model_dump(mode="json"),
    }
    await ws_manager.broadcast_to_restaurant(
        str(order.restaurant_id),
        "ITEM_FEEDBACK_UPDATED",
        broadcast_payload,
    )
    await ws_manager.broadcast_to_menu(
        str(order.restaurant_id),
        "ITEM_FEEDBACK_UPDATED",
        broadcast_payload,
    )
    await ws_manager.broadcast_to_order(
        order.public_order_token,
        "ITEM_FEEDBACK_UPDATED",
        broadcast_payload,
    )

    return {
        "review": ItemReviewResponse.model_validate(review),
        "aggregate": aggregate,
    }


async def submit_or_update_reaction(
    db: AsyncSession,
    public_order_token: str,
    order_item_id: uuid.UUID,
    reaction: ReactionType,
) -> Dict[str, Any]:
    """
    Submit or update emoji reaction.
    Enforces uniqueness per order item: updates choice without vote inflation.
    """
    query = (
        select(Order)
        .where(Order.public_order_token == public_order_token)
        .options(selectinload(Order.items))
    )
    result = await db.execute(query)
    order = result.scalar_one_or_none()

    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    if order.status not in (OrderStatus.SERVED, OrderStatus.COMPLETED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Item reactions can only be submitted after dishes have been served (Current status: {order.status.value})",
        )

    target_item: Optional[OrderItem] = None
    for it in order.items:
        if it.id == order_item_id:
            target_item = it
            break

    if not target_item or not target_item.menu_item_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order item not found in this order",
        )

    reaction_query = select(ItemReaction).where(ItemReaction.order_item_id == order_item_id)
    rx_res = await db.execute(reaction_query)
    rx_record = rx_res.scalar_one_or_none()

    now = datetime.now(timezone.utc)
    if rx_record:
        rx_record.reaction = reaction
        rx_record.updated_at = now
    else:
        rx_record = ItemReaction(
            restaurant_id=order.restaurant_id,
            menu_item_id=target_item.menu_item_id,
            order_id=order.id,
            order_item_id=order_item_id,
            reaction=reaction,
            created_at=now,
            updated_at=now,
        )
        db.add(rx_record)

    await db.commit()
    await db.refresh(rx_record)

    aggregate = await get_item_aggregate_feedback(
        db, target_item.menu_item_id, order.restaurant_id
    )

    broadcast_payload = {
        "menu_item_id": str(target_item.menu_item_id),
        "order_item_id": str(order_item_id),
        "aggregate": aggregate.model_dump(mode="json"),
        "reaction": ItemReactionResponse.model_validate(rx_record).model_dump(mode="json"),
    }
    await ws_manager.broadcast_to_restaurant(
        str(order.restaurant_id),
        "ITEM_FEEDBACK_UPDATED",
        broadcast_payload,
    )
    await ws_manager.broadcast_to_menu(
        str(order.restaurant_id),
        "ITEM_FEEDBACK_UPDATED",
        broadcast_payload,
    )
    await ws_manager.broadcast_to_order(
        order.public_order_token,
        "ITEM_FEEDBACK_UPDATED",
        broadcast_payload,
    )

    return {
        "reaction": ItemReactionResponse.model_validate(rx_record),
        "aggregate": aggregate,
    }


async def get_order_feedback_status(
    db: AsyncSession,
    public_order_token: str,
) -> OrderFeedbackStatusResponse:
    """
    Get full feedback state for all items in an order.
    """
    query = (
        select(Order)
        .where(Order.public_order_token == public_order_token)
        .options(selectinload(Order.items))
    )
    result = await db.execute(query)
    order = result.scalar_one_or_none()

    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    is_eligible = order.status in (OrderStatus.SERVED, OrderStatus.COMPLETED)
    order_item_ids = [it.id for it in order.items]

    # Fetch all reviews and reactions for these items
    reviews_map = {}
    reactions_map = {}

    if order_item_ids:
        rev_q = select(ItemReview).where(ItemReview.order_item_id.in_(order_item_ids))
        rev_res = await db.execute(rev_q)
        for r in rev_res.scalars().all():
            reviews_map[r.order_item_id] = ItemReviewResponse.model_validate(r)

        rx_q = select(ItemReaction).where(ItemReaction.order_item_id.in_(order_item_ids))
        rx_res = await db.execute(rx_q)
        for rx in rx_res.scalars().all():
            reactions_map[rx.order_item_id] = ItemReactionResponse.model_validate(rx)

    items_state = []
    for it in order.items:
        items_state.append(
            OrderItemFeedbackState(
                order_item_id=it.id,
                menu_item_id=it.menu_item_id or uuid.uuid4(),
                item_name=it.item_name_snapshot,
                review=reviews_map.get(it.id),
                reaction=reactions_map.get(it.id),
            )
        )

    return OrderFeedbackStatusResponse(
        order_id=order.id,
        public_order_token=order.public_order_token,
        order_status=order.status.value,
        is_eligible=is_eligible,
        items=items_state,
    )


async def flag_review(
    db: AsyncSession,
    restaurant_id: uuid.UUID,
    review_id: uuid.UUID,
    is_flagged: bool,
) -> ItemReviewResponse:
    """
    Moderation endpoint: Restaurant owner/staff can flag or unflag offensive review text.
    Does not delete or falsify the numerical star rating.
    """
    query = select(ItemReview).where(
        ItemReview.id == review_id,
        ItemReview.restaurant_id == restaurant_id,
    )
    result = await db.execute(query)
    review = result.scalar_one_or_none()

    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Review not found for this restaurant",
        )

    review.is_flagged = is_flagged
    review.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(review)
    invalidate_item_feedback_cache(target_item.menu_item_id)

    # Re-broadcast updated aggregates to refresh public review displays
    aggregate = await get_item_aggregate_feedback(
        db, review.menu_item_id, restaurant_id
    )
    await ws_manager.broadcast_to_restaurant(
        str(restaurant_id),
        "ITEM_FEEDBACK_UPDATED",
        {
            "menu_item_id": str(review.menu_item_id),
            "aggregate": aggregate.model_dump(mode="json"),
            "review": ItemReviewResponse.model_validate(review).model_dump(mode="json"),
        },
    )
    await ws_manager.broadcast_to_menu(
        str(restaurant_id),
        "ITEM_FEEDBACK_UPDATED",
        {
            "menu_item_id": str(review.menu_item_id),
            "aggregate": aggregate.model_dump(mode="json"),
            "review": ItemReviewResponse.model_validate(review).model_dump(mode="json"),
        },
    )

    return ItemReviewResponse.model_validate(review)


async def get_restaurant_reviews(
    db: AsyncSession,
    restaurant_id: uuid.UUID,
    limit: int = 50,
) -> List[ItemReviewResponse]:
    """
    Retrieve restaurant reviews for management & moderation.
    """
    query = (
        select(ItemReview)
        .where(ItemReview.restaurant_id == restaurant_id)
        .order_by(ItemReview.created_at.desc())
        .limit(limit)
    )
    result = await db.execute(query)
    return [ItemReviewResponse.model_validate(r) for r in result.scalars().all()]
