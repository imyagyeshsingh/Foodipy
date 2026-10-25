import uuid
from typing import Dict, Any
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from services.api.app.core.security import get_tenant_context, TenantContext
from services.api.app.db.session import get_db
from services.api.app.schemas.payment import (
    PaymentRecordRequest,
    PaymentVoidRequest,
    PaymentResponse,
    OrderSettlementSummaryResponse,
)
from services.api.app.services.payment_service import (
    record_payment as service_record_payment,
    void_payment as service_void_payment,
    get_order_settlement as service_get_order_settlement,
)

router = APIRouter(prefix="/restaurant/orders", tags=["Restaurant Payments & Audit"])


@router.post("/{order_id}/payments", status_code=status.HTTP_201_CREATED)
async def record_order_payment(
    order_id: uuid.UUID,
    payload: PaymentRecordRequest,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """
    Record an offline payment (Cash, UPI Direct, Card POS) for a table order.
    Enforces balance validation, updates order payment status, records an immutable
    audit trail entry, and broadcasts real-time PAYMENT_STATUS_UPDATED event.
    """
    actor_id = f"STAFF_{tenant.user_id}"
    return await service_record_payment(
        db=db,
        restaurant_id=tenant.restaurant_id,
        order_id=order_id,
        amount_minor=payload.amount_minor,
        method=payload.method,
        recorded_by=actor_id,
        notes=payload.notes,
    )


@router.post("/{order_id}/payments/{payment_id}/void")
async def void_order_payment(
    order_id: uuid.UUID,
    payment_id: uuid.UUID,
    payload: PaymentVoidRequest,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """
    Void a previously recorded payment.
    Requires a non-empty audit reason, recalculates the order payment status,
    appends an immutable audit event, and broadcasts real-time PAYMENT_STATUS_UPDATED event.
    """
    actor_id = f"STAFF_{tenant.user_id}"
    return await service_void_payment(
        db=db,
        restaurant_id=tenant.restaurant_id,
        order_id=order_id,
        payment_id=payment_id,
        actor_id=actor_id,
        reason=payload.reason,
    )


@router.get("/{order_id}/settlement", response_model=OrderSettlementSummaryResponse)
async def get_order_settlement(
    order_id: uuid.UUID,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """
    Retrieve full settlement status and immutable payment audit trail for an order.
    """
    return await service_get_order_settlement(
        db=db,
        restaurant_id=tenant.restaurant_id,
        order_id=order_id,
    )
