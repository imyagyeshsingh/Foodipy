import uuid
from datetime import datetime, timezone
from typing import List, Tuple, Dict, Any, Optional
from fastapi import HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from services.api.app.models.order import (
    Order,
    OrderItem,
    OrderStatusHistory,
    OrderStatus,
    OrderSource,
    PaymentStatus,
    generate_public_order_token,
)
from services.api.app.models.menu import MenuItem, MenuItemVariant, MenuItemAddon
from services.api.app.models.table import RestaurantTable
from services.api.app.schemas.order import (
    OrderItemCreate,
    OrderResponse,
    OrderItemResponse,
    OrderStatusHistoryResponse,
)


def format_currency(minor_amount: int, currency: str = "INR") -> str:
    symbol = "₹" if currency == "INR" else "$"
    return f"{symbol}{(minor_amount / 100):.2f}"


def format_order_response(order: Order) -> OrderResponse:
    payments = order.__dict__.get("payments", []) or []
    paid_minor = sum(
        p.amount_minor
        for p in payments
        if str(getattr(p, "status", "")) == "PAID" or getattr(getattr(p, "status", None), "value", None) == "PAID"
    )
    remaining_balance_minor = max(0, order.total_minor - paid_minor)

    return OrderResponse(
        id=order.id,
        restaurant_id=order.restaurant_id,
        table_id=order.table_id,
        table_number=order.table.table_number if order.table else None,
        order_code=order.order_code,
        public_order_token=order.public_order_token,
        source=order.source,
        status=order.status,
        payment_status=order.payment_status,
        currency=order.currency,
        subtotal_minor=order.subtotal_minor,
        formatted_subtotal=format_currency(order.subtotal_minor, order.currency),
        tax_minor=order.tax_minor,
        formatted_tax=format_currency(order.tax_minor, order.currency),
        total_minor=order.total_minor,
        formatted_total=format_currency(order.total_minor, order.currency),
        paid_minor=paid_minor,
        formatted_paid=format_currency(paid_minor, order.currency),
        remaining_balance_minor=remaining_balance_minor,
        formatted_remaining_balance=format_currency(remaining_balance_minor, order.currency),
        special_instructions=order.special_instructions,
        customer_name=order.customer_name,
        customer_phone=order.customer_phone,
        items=[
            OrderItemResponse(
                id=item.id,
                menu_item_id=item.menu_item_id,
                item_name_snapshot=item.item_name_snapshot,
                unit_price_snapshot_minor=item.unit_price_snapshot_minor,
                formatted_unit_price=format_currency(item.unit_price_snapshot_minor, order.currency),
                quantity=item.quantity,
                options_snapshot=item.options_snapshot,
                line_total_minor=item.line_total_minor,
                formatted_line_total=format_currency(item.line_total_minor, order.currency),
                special_instructions=item.special_instructions,
            )
            for item in order.items
        ],
        status_history=[
            OrderStatusHistoryResponse(
                id=h.id,
                prior_status=h.prior_status,
                new_status=h.new_status,
                changed_by=h.changed_by,
                reason=h.reason,
                timestamp=h.timestamp,
            )
            for h in order.status_history
        ],
        created_at=order.created_at,
    )


async def generate_next_order_code(restaurant_id: uuid.UUID, db: AsyncSession) -> str:
    """Generate sequential daily human-readable order code, e.g., #ORD-101."""
    count_query = select(func.count(Order.id)).where(Order.restaurant_id == restaurant_id)
    result = await db.execute(count_query)
    total_orders = result.scalar_one() or 0
    return f"ORD-{(total_orders + 101):04d}"


async def calculate_and_snapshot_items(
    restaurant_id: uuid.UUID,
    items_in: List[OrderItemCreate],
    db: AsyncSession,
) -> Tuple[List[Dict[str, Any]], int, int, int]:
    """
    Server-authoritative calculation:
    - Verifies availability of every item in database
    - Fetches true base prices, variant price deltas, and addon prices
    - Generates immutable snapshot dictionaries for order line items
    - Computes subtotal, tax (5%), and total in minor units
    """
    item_ids = [i.menu_item_id for i in items_in]
    query = (
        select(MenuItem)
        .options(
            selectinload(MenuItem.variants),
            selectinload(MenuItem.addons),
        )
        .where(
            MenuItem.id.in_(item_ids),
            MenuItem.restaurant_id == restaurant_id,
        )
    )
    result = await db.execute(query)
    db_items = {item.id: item for item in result.scalars().all()}

    processed_items: List[Dict[str, Any]] = []
    subtotal_minor = 0

    for requested in items_in:
        item = db_items.get(requested.menu_item_id)
        if not item:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Menu item {requested.menu_item_id} not found in this restaurant",
            )
        if not item.is_available:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"'{item.name}' is currently unavailable/sold out",
            )

        unit_price = item.price_minor
        options_snapshot: Dict[str, Any] = {"variant": None, "addons": []}

        # Resolve Variant
        if requested.variant_id:
            variant = next((v for v in item.variants if v.id == requested.variant_id), None)
            if not variant:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Invalid variant for dish '{item.name}'",
                )
            unit_price += variant.price_delta_minor
            options_snapshot["variant"] = {
                "id": str(variant.id),
                "name": variant.name,
                "price_delta_minor": variant.price_delta_minor,
            }

        # Resolve Addons
        if requested.addon_ids:
            for addon_id in requested.addon_ids:
                addon = next((a for a in item.addons if a.id == addon_id), None)
                if not addon or not addon.is_active:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Invalid or inactive addon for dish '{item.name}'",
                    )
                unit_price += addon.price_minor
                options_snapshot["addons"].append({
                    "id": str(addon.id),
                    "name": addon.name,
                    "price_minor": addon.price_minor,
                })

        line_total = unit_price * requested.quantity
        subtotal_minor += line_total

        processed_items.append({
            "menu_item_id": item.id,
            "item_name_snapshot": item.name,
            "unit_price_snapshot_minor": unit_price,
            "quantity": requested.quantity,
            "options_snapshot": options_snapshot,
            "line_total_minor": line_total,
            "special_instructions": requested.special_instructions,
        })

    # Standard 5% Restaurant GST / Tax calculation
    tax_minor = round(subtotal_minor * 0.05)
    total_minor = subtotal_minor + tax_minor

    return processed_items, subtotal_minor, tax_minor, total_minor


async def create_order_atomic(
    restaurant_id: uuid.UUID,
    currency: str,
    source: OrderSource,
    items_in: List[OrderItemCreate],
    table_id: Optional[uuid.UUID],
    special_instructions: Optional[str],
    customer_name: Optional[str],
    customer_phone: Optional[str],
    idempotency_key: Optional[str],
    changed_by_actor: str,
    db: AsyncSession,
) -> Order:
    """Atomic, server-authoritative, idempotent order creation."""

    # 1. Idempotency Check
    if idempotency_key:
        existing_order = await db.execute(
            select(Order)
            .options(
                selectinload(Order.items),
                selectinload(Order.status_history),
                selectinload(Order.table),
            )
            .where(
                Order.restaurant_id == restaurant_id,
                Order.idempotency_key == idempotency_key,
            )
        )
        found = existing_order.scalar_one_or_none()
        if found:
            return found

    # 2. Server-Authoritative Price and Item Verification
    (
        processed_items,
        subtotal_minor,
        tax_minor,
        total_minor,
    ) = await calculate_and_snapshot_items(restaurant_id, items_in, db)

    order_code = await generate_next_order_code(restaurant_id, db)
    public_order_token = generate_public_order_token()

    order = Order(
        restaurant_id=restaurant_id,
        table_id=table_id,
        order_code=order_code,
        public_order_token=public_order_token,
        source=source,
        status=OrderStatus.NEW,
        payment_status=PaymentStatus.UNPAID,
        currency=currency,
        subtotal_minor=subtotal_minor,
        tax_minor=tax_minor,
        total_minor=total_minor,
        idempotency_key=idempotency_key,
        special_instructions=special_instructions,
        customer_name=customer_name,
        customer_phone=customer_phone,
    )
    db.add(order)
    await db.flush()

    # 3. Add Line Item Snapshots
    for item_data in processed_items:
        db.add(
            OrderItem(
                order_id=order.id,
                menu_item_id=item_data["menu_item_id"],
                item_name_snapshot=item_data["item_name_snapshot"],
                unit_price_snapshot_minor=item_data["unit_price_snapshot_minor"],
                quantity=item_data["quantity"],
                options_snapshot=item_data["options_snapshot"],
                line_total_minor=item_data["line_total_minor"],
                special_instructions=item_data["special_instructions"],
            )
        )

    # 4. Add Initial Status History Entry
    db.add(
        OrderStatusHistory(
            order_id=order.id,
            prior_status=None,
            new_status=OrderStatus.NEW.value,
            changed_by=changed_by_actor,
            reason="Order received by system",
        )
    )

    await db.commit()

    # 5. Reload with full relations
    reloaded = await db.execute(
        select(Order)
        .options(
            selectinload(Order.items),
            selectinload(Order.status_history),
            selectinload(Order.table),
            selectinload(Order.payments),
        )
        .where(Order.id == order.id)
    )
    return reloaded.scalar_one()
