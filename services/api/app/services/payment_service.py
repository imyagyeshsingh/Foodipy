import uuid
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from fastapi import HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from services.api.app.models.order import Order, PaymentStatus, OrderStatus
from services.api.app.models.payment import (
    Payment,
    PaymentMethod,
    PaymentRecordStatus,
    PaymentAuditEvent,
    PaymentAuditAction,
)
from services.api.app.services.order_service import format_currency, format_order_response
from services.api.app.websocket.manager import ws_manager


def format_payment_response(payment: Payment) -> Dict[str, Any]:
    return {
        "id": payment.id,
        "restaurant_id": payment.restaurant_id,
        "order_id": payment.order_id,
        "amount_minor": payment.amount_minor,
        "formatted_amount": format_currency(payment.amount_minor, payment.currency),
        "currency": payment.currency,
        "method": payment.method,
        "status": payment.status,
        "recorded_by": payment.recorded_by,
        "paid_at": payment.paid_at,
        "notes": payment.notes,
        "created_at": payment.created_at,
    }


def format_audit_event_response(event: PaymentAuditEvent) -> Dict[str, Any]:
    return {
        "id": event.id,
        "order_id": event.order_id,
        "payment_id": event.payment_id,
        "actor_id": event.actor_id,
        "action": event.action,
        "before_state": event.before_state,
        "after_state": event.after_state,
        "reason": event.reason,
        "timestamp": event.timestamp,
    }


async def get_order_paid_total(db: AsyncSession, order_id: uuid.UUID) -> int:
    """Calculate the sum of all non-voided payments for an order."""
    query = (
        select(func.coalesce(func.sum(Payment.amount_minor), 0))
        .where(Payment.order_id == order_id)
        .where(Payment.status == PaymentRecordStatus.PAID)
    )
    result = await db.execute(query)
    return int(result.scalar_one())


async def record_payment(
    db: AsyncSession,
    restaurant_id: uuid.UUID,
    order_id: uuid.UUID,
    amount_minor: int,
    method: PaymentMethod,
    recorded_by: str,
    notes: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Record an offline payment (Cash, UPI Direct, Card Terminal) with:
    - Pessimistic row locking
    - Outstanding balance validation
    - Decoupled payment status calculation
    - Immutable audit event creation
    - Real-time WebSocket broadcast (PAYMENT_STATUS_UPDATED)
    """
    if amount_minor <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment amount must be greater than zero",
        )

    # 1. Fetch order with pessimistic lock
    query = (
        select(Order)
        .where(Order.id == order_id, Order.restaurant_id == restaurant_id)
        .options(
            selectinload(Order.items),
            selectinload(Order.status_history),
            selectinload(Order.table),
            selectinload(Order.payments),
        )
        .with_for_update()
    )
    result = await db.execute(query)
    order = result.scalar_one_or_none()

    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found for this restaurant",
        )

    if order.status == OrderStatus.CANCELLED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot record payment for a cancelled order",
        )

    # 2. Check current paid amount & remaining balance
    current_paid_minor = await get_order_paid_total(db, order.id)
    remaining_balance_minor = max(0, order.total_minor - current_paid_minor)

    if amount_minor > remaining_balance_minor:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Payment amount ({format_currency(amount_minor, order.currency)}) exceeds "
                f"remaining balance ({format_currency(remaining_balance_minor, order.currency)})"
            ),
        )

    prior_payment_status = order.payment_status

    # 3. Create Payment record
    payment = Payment(
        restaurant_id=restaurant_id,
        order_id=order.id,
        amount_minor=amount_minor,
        currency=order.currency,
        method=method,
        status=PaymentRecordStatus.PAID,
        recorded_by=recorded_by,
        paid_at=datetime.now(timezone.utc),
        notes=notes,
    )
    db.add(payment)
    await db.flush()

    # 4. Update order payment status
    new_paid_minor = current_paid_minor + amount_minor
    new_remaining_minor = max(0, order.total_minor - new_paid_minor)

    if new_paid_minor >= order.total_minor:
        order.payment_status = PaymentStatus.PAID
    elif new_paid_minor > 0:
        order.payment_status = PaymentStatus.PARTIALLY_PAID
    else:
        order.payment_status = PaymentStatus.UNPAID

    # 5. Create immutable PaymentAuditEvent
    audit_event = PaymentAuditEvent(
        restaurant_id=restaurant_id,
        order_id=order.id,
        payment_id=payment.id,
        actor_id=recorded_by,
        action=PaymentAuditAction.RECORDED,
        before_state={
            "payment_status": prior_payment_status.value,
            "paid_minor": current_paid_minor,
            "remaining_balance_minor": remaining_balance_minor,
        },
        after_state={
            "payment_status": order.payment_status.value,
            "paid_minor": new_paid_minor,
            "remaining_balance_minor": new_remaining_minor,
            "payment_id": str(payment.id),
            "amount_minor": amount_minor,
            "method": method.value,
        },
        reason=notes,
        timestamp=datetime.now(timezone.utc),
    )
    db.add(audit_event)

    # 6. Commit to database
    await db.commit()
    await db.refresh(payment)
    await db.refresh(order)

    # 7. Formulate live update payload
    formatted_order = format_order_response(order)
    formatted_payment = format_payment_response(payment)

    broadcast_data = {
        "order": formatted_order.model_dump(mode="json") if hasattr(formatted_order, "model_dump") else formatted_order,
        "payment": formatted_payment,
        "paid_minor": new_paid_minor,
        "remaining_balance_minor": new_remaining_minor,
        "payment_status": order.payment_status.value,
    }

    # 8. Broadcast real-time WebSocket event to kitchen and diner
    await ws_manager.broadcast_to_restaurant(
        str(restaurant_id),
        "PAYMENT_STATUS_UPDATED",
        broadcast_data,
    )
    await ws_manager.broadcast_to_order(
        order.public_order_token,
        "PAYMENT_STATUS_UPDATED",
        broadcast_data,
    )

    return {
        "payment": formatted_payment,
        "settlement": {
            "order_id": order.id,
            "currency": order.currency,
            "total_minor": order.total_minor,
            "formatted_total": format_currency(order.total_minor, order.currency),
            "paid_minor": new_paid_minor,
            "formatted_paid": format_currency(new_paid_minor, order.currency),
            "remaining_balance_minor": new_remaining_minor,
            "formatted_remaining_balance": format_currency(new_remaining_minor, order.currency),
            "payment_status": order.payment_status,
        },
    }


async def void_payment(
    db: AsyncSession,
    restaurant_id: uuid.UUID,
    order_id: uuid.UUID,
    payment_id: uuid.UUID,
    actor_id: str,
    reason: str,
) -> Dict[str, Any]:
    """
    Void a previously recorded payment with:
    - Validation that payment is active
    - Recalculation of order payment status
    - Creation of immutable audit trail entry
    - Real-time WebSocket broadcast
    """
    # 1. Fetch payment and order with lock
    query = (
        select(Payment)
        .where(
            Payment.id == payment_id,
            Payment.order_id == order_id,
            Payment.restaurant_id == restaurant_id,
        )
        .with_for_update()
    )
    result = await db.execute(query)
    payment = result.scalar_one_or_none()

    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found for this order",
        )

    if payment.status == PaymentRecordStatus.VOIDED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment has already been voided",
        )

    order_query = (
        select(Order)
        .where(Order.id == order_id, Order.restaurant_id == restaurant_id)
        .options(
            selectinload(Order.items),
            selectinload(Order.status_history),
            selectinload(Order.table),
        )
        .with_for_update()
    )
    order_result = await db.execute(order_query)
    order = order_result.scalar_one_or_none()

    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    prior_payment_status = order.payment_status

    # 2. Mark payment voided
    payment.status = PaymentRecordStatus.VOIDED
    await db.flush()

    # 3. Recalculate remaining paid amount
    new_paid_minor = await get_order_paid_total(db, order.id)
    new_remaining_minor = max(0, order.total_minor - new_paid_minor)

    if new_paid_minor == 0:
        order.payment_status = PaymentStatus.UNPAID
    elif new_paid_minor >= order.total_minor:
        order.payment_status = PaymentStatus.PAID
    else:
        order.payment_status = PaymentStatus.PARTIALLY_PAID

    # 4. Create immutable PaymentAuditEvent
    audit_event = PaymentAuditEvent(
        restaurant_id=restaurant_id,
        order_id=order.id,
        payment_id=payment.id,
        actor_id=actor_id,
        action=PaymentAuditAction.VOIDED,
        before_state={
            "payment_status": prior_payment_status.value,
            "payment_record_status": PaymentRecordStatus.PAID.value,
            "amount_minor": payment.amount_minor,
        },
        after_state={
            "payment_status": order.payment_status.value,
            "payment_record_status": PaymentRecordStatus.VOIDED.value,
            "paid_minor": new_paid_minor,
            "remaining_balance_minor": new_remaining_minor,
        },
        reason=reason,
        timestamp=datetime.now(timezone.utc),
    )
    db.add(audit_event)

    # 5. Commit
    await db.commit()
    await db.refresh(payment)
    await db.refresh(order)

    formatted_order = format_order_response(order)
    formatted_payment = format_payment_response(payment)

    broadcast_data = {
        "order": formatted_order.model_dump(mode="json") if hasattr(formatted_order, "model_dump") else formatted_order,
        "payment": formatted_payment,
        "paid_minor": new_paid_minor,
        "remaining_balance_minor": new_remaining_minor,
        "payment_status": order.payment_status.value,
        "voided": True,
        "reason": reason,
    }

    # 6. Real-time broadcast
    await ws_manager.broadcast_to_restaurant(
        str(restaurant_id),
        "PAYMENT_STATUS_UPDATED",
        broadcast_data,
    )
    await ws_manager.broadcast_to_order(
        order.public_order_token,
        "PAYMENT_STATUS_UPDATED",
        broadcast_data,
    )

    return {
        "payment": formatted_payment,
        "settlement": {
            "order_id": order.id,
            "currency": order.currency,
            "total_minor": order.total_minor,
            "formatted_total": format_currency(order.total_minor, order.currency),
            "paid_minor": new_paid_minor,
            "formatted_paid": format_currency(new_paid_minor, order.currency),
            "remaining_balance_minor": new_remaining_minor,
            "formatted_remaining_balance": format_currency(new_remaining_minor, order.currency),
            "payment_status": order.payment_status,
        },
    }


async def get_order_settlement(
    db: AsyncSession,
    restaurant_id: uuid.UUID,
    order_id: uuid.UUID,
) -> Dict[str, Any]:
    """Retrieve complete payment settlement and immutable audit trail for an order."""
    query = (
        select(Order)
        .where(Order.id == order_id, Order.restaurant_id == restaurant_id)
        .options(
            selectinload(Order.payments),
            selectinload(Order.payment_audit_events),
        )
    )
    result = await db.execute(query)
    order = result.scalar_one_or_none()

    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    paid_minor = sum(p.amount_minor for p in order.payments if p.status == PaymentRecordStatus.PAID)
    remaining_balance_minor = max(0, order.total_minor - paid_minor)

    payments_formatted = [format_payment_response(p) for p in order.payments]
    audit_formatted = [format_audit_event_response(a) for a in order.payment_audit_events]

    return {
        "order_id": order.id,
        "currency": order.currency,
        "total_minor": order.total_minor,
        "formatted_total": format_currency(order.total_minor, order.currency),
        "paid_minor": paid_minor,
        "formatted_paid": format_currency(paid_minor, order.currency),
        "remaining_balance_minor": remaining_balance_minor,
        "formatted_remaining_balance": format_currency(remaining_balance_minor, order.currency),
        "payment_status": order.payment_status,
        "payments": payments_formatted,
        "audit_events": audit_formatted,
    }
