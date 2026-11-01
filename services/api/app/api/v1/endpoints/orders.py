import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from services.api.app.core.security import get_tenant_context, TenantContext
from services.api.app.db.session import get_db
from services.api.app.models.order import (
    Order,
    OrderItem,
    OrderStatusHistory,
    OrderStatus,
    OrderSource,
    PaymentStatus,
)
from services.api.app.models.tenant import MemberRole
from services.api.app.models.table import RestaurantTable
from services.api.app.schemas.order import (
    OrderResponse,
    OrderItemResponse,
    OrderStatusHistoryResponse,
    OrderSubmitStaff,
    OrderStatusUpdate,
)
from services.api.app.services.order_service import (
    create_order_atomic,
    format_currency,
    format_order_response,
)
from services.api.app.websocket.manager import ws_manager

router = APIRouter(prefix="/restaurant/orders", tags=["Restaurant Orders"])

LEGAL_TRANSITIONS = {
    OrderStatus.NEW: [OrderStatus.ACCEPTED, OrderStatus.CANCELLED],
    OrderStatus.ACCEPTED: [OrderStatus.ACCEPTED, OrderStatus.PREPARING, OrderStatus.CANCELLED],
    OrderStatus.PREPARING: [OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.CANCELLED],
    OrderStatus.READY: [OrderStatus.SERVED, OrderStatus.CANCELLED],
    OrderStatus.SERVED: [OrderStatus.COMPLETED],
    OrderStatus.COMPLETED: [],
    OrderStatus.CANCELLED: [],
}


@router.get("", response_model=List[OrderResponse])
async def list_restaurant_orders(
    order_status: Optional[OrderStatus] = Query(None, alias="status"),
    table_id: Optional[uuid.UUID] = Query(None),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """
    List orders for this restaurant with strict multi-tenant scoping.
    Ordered by newest first.
    """
    query = (
        select(Order)
        .options(
            selectinload(Order.items),
            selectinload(Order.status_history),
            selectinload(Order.table),
            selectinload(Order.payments),
        )
        .where(Order.restaurant_id == tenant.restaurant_id)
        .order_by(Order.created_at.desc())
        .limit(limit)
        .offset(offset)
    )

    if order_status:
        query = query.where(Order.status == order_status)
    if table_id:
        query = query.where(Order.table_id == table_id)

    result = await db.execute(query)
    orders = result.scalars().all()
    return [format_order_response(o) for o in orders]


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def create_staff_order(
    payload: OrderSubmitStaff,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Staff order entry for table-side waiter or front counter ordering."""
    table_obj = None
    if payload.table_id:
        tbl_check = await db.execute(
            select(RestaurantTable).where(
                RestaurantTable.id == payload.table_id,
                RestaurantTable.restaurant_id == tenant.restaurant_id,
            )
        )
        table_obj = tbl_check.scalar_one_or_none()
        if not table_obj:
            raise HTTPException(status_code=400, detail="Invalid table for this restaurant")

    order = await create_order_atomic(
        restaurant_id=tenant.restaurant_id,
        currency=tenant.restaurant.currency or "INR",
        source=payload.source,
        items_in=payload.items,
        table_id=payload.table_id,
        special_instructions=payload.special_instructions,
        customer_name=payload.customer_name,
        customer_phone=None,
        idempotency_key=payload.idempotency_key,
        changed_by_actor=f"STAFF_{tenant.user_id}",
        db=db,
    )
    if table_obj:
        order.table = table_obj
    response = format_order_response(order)
    # Broadcast to restaurant kitchen room
    await ws_manager.broadcast_to_restaurant(
        str(tenant.restaurant_id),
        "ORDER_CREATED",
        response.model_dump(mode="json"),
    )
    return response


@router.get("/{order_id}", response_model=OrderResponse)
async def get_order_detail(
    order_id: uuid.UUID,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve full details for a single tenant order."""
    query = (
        select(Order)
        .options(
            selectinload(Order.items),
            selectinload(Order.status_history),
            selectinload(Order.table),
            selectinload(Order.payments),
        )
        .where(
            Order.id == order_id,
            Order.restaurant_id == tenant.restaurant_id,
        )
    )
    result = await db.execute(query)
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    return format_order_response(order)


@router.patch("/{order_id}/status", response_model=OrderResponse)
async def update_order_status(
    order_id: uuid.UUID,
    payload: OrderStatusUpdate,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """
    Transition order status (e.g. NEW -> ACCEPTED -> PREPARING -> READY -> SERVED).
    Enforces state machine rules and broadcasts live WebSocket event.
    """
    query = (
        select(Order)
        .options(
            selectinload(Order.items),
            selectinload(Order.status_history),
            selectinload(Order.table),
            selectinload(Order.payments),
        )
        .where(
            Order.id == order_id,
            Order.restaurant_id == tenant.restaurant_id,
        )
    )
    result = await db.execute(query)
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    # State Machine Validation
    allowed_transitions = LEGAL_TRANSITIONS.get(order.status, [])
    if payload.status not in allowed_transitions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Illegal transition from '{order.status.value}' to '{payload.status.value}'. Allowed: {[s.value for s in allowed_transitions]}",
        )

    prior_status = order.status.value
    order.status = payload.status

    db.add(
        OrderStatusHistory(
            order_id=order.id,
            prior_status=prior_status,
            new_status=payload.status.value,
            changed_by=f"STAFF_{tenant.user_id}",
            reason=payload.reason,
        )
    )

    # 1. Persist Before Publish: DB commit first
    await db.commit()
    await db.refresh(order)

    response = format_order_response(order)
    resp_dict = response.model_dump(mode="json")

    # 2. Publish: Broadcast to restaurant kitchen screens and diner live screen
    await ws_manager.broadcast_to_restaurant(
        str(tenant.restaurant_id),
        "ORDER_STATUS_UPDATED",
        resp_dict,
    )
    await ws_manager.broadcast_to_order(
        order.public_order_token,
        "ORDER_STATUS_UPDATED",
        resp_dict,
    )

    return response
