from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload, selectinload

from services.api.app.db.session import AsyncSessionLocal, get_db
from services.api.app.models.menu import (
    AssetType,
    MenuCategory,
    MenuItem,
    MenuItemAsset,
    MenuItemVideo,
)
from services.api.app.models.table import RestaurantTable
from services.api.app.models.tenant import Restaurant, RestaurantStatus
from services.api.app.schemas.menu import (
    AddonResponse,
    PublicCategoryWithItems,
    PublicMenuItem,
    PublicMenuResponse,
    VariantResponse,
    VideoResponse,
)
from services.api.app.schemas.table import TablePublicContext
from services.api.app.schemas.tenant import PromoBanner
from services.api.app.schemas.order import (
    OrderResponse,
    OrderItemResponse,
    OrderStatusHistoryResponse,
    OrderPreviewRequest,
    OrderPreviewResponse,
    OrderSubmitPublic,
)

router = APIRouter(prefix="/public", tags=["Public Customer"])


def format_currency_amount(amount_minor: int, currency: str = "INR") -> str:
    """Format integer minor units into human readable currency."""
    major = amount_minor / 100.0
    symbol = "₹" if currency == "INR" else "$"
    return f"{symbol}{major:.2f}"


import time

# Ultra-fast in-memory caching for public menu & table resolution
_PUBLIC_MENU_CACHE: dict[str, tuple[float, PublicMenuResponse]] = {}
_TABLE_CONTEXT_CACHE: dict[str, tuple[float, TablePublicContext]] = {}
MENU_CACHE_TTL_SECONDS = 60.0  # 60-second in-memory cache for instant 1ms response


def invalidate_menu_cache(restaurant_id: Optional[str] = None):
    """Invalidate public menu cache when items, categories, or tables are updated."""
    if restaurant_id:
        _PUBLIC_MENU_CACHE.pop(str(restaurant_id), None)
        keys_to_remove = [k for k, (_, ctx) in _TABLE_CONTEXT_CACHE.items() if str(ctx.restaurant_id) == str(restaurant_id)]
        for k in keys_to_remove:
            _TABLE_CONTEXT_CACHE.pop(k, None)
    else:
        _PUBLIC_MENU_CACHE.clear()
        _TABLE_CONTEXT_CACHE.clear()


async def build_public_menu_for_restaurant(restaurant: Restaurant, db: AsyncSession) -> PublicMenuResponse:
    """Helper to query active categories and construct the public menu response with in-memory caching."""
    cache_key = str(restaurant.id)
    now = time.time()
    if cache_key in _PUBLIC_MENU_CACHE:
        cached_time, cached_val = _PUBLIC_MENU_CACHE[cache_key]
        if now - cached_time < MENU_CACHE_TTL_SECONDS:
            return cached_val

    cat_query = (
        select(MenuCategory)
        .options(
            selectinload(MenuCategory.items).selectinload(MenuItem.assets),
            selectinload(MenuCategory.items).selectinload(MenuItem.videos),
            selectinload(MenuCategory.items).selectinload(MenuItem.variants),
            selectinload(MenuCategory.items).selectinload(MenuItem.addons),
        )
        .where(
            MenuCategory.restaurant_id == restaurant.id,
            MenuCategory.is_active.is_(True),
        )
        .order_by(MenuCategory.display_order.asc(), MenuCategory.name.asc())
    )
    cat_result = await db.execute(cat_query)
    categories = cat_result.scalars().all()

    formatted_categories: List[PublicCategoryWithItems] = []
    for cat in categories:
        items_list: List[PublicMenuItem] = []
        for item in cat.items:
            if not item.is_available:
                continue

            # Find photo & 3D model (newest first)
            image_url = None
            model_3d_url = None
            for asset in reversed(item.assets):
                if asset.asset_type == AssetType.IMAGE and not image_url:
                    image_url = asset.provider_url
                elif asset.asset_type == AssetType.MODEL_3D and not model_3d_url:
                    model_3d_url = asset.provider_url

            # Find primary active video (Instagram or YouTube)
            video_data = None
            for vid in item.videos:
                if vid.is_active:
                    video_data = VideoResponse.model_validate(vid)
                    break

            items_list.append(
                PublicMenuItem(
                    id=item.id,
                    name=item.name,
                    description=item.description,
                    price_minor=item.price_minor,
                    currency=item.currency,
                    formatted_price=format_currency_amount(item.price_minor, item.currency),
                    is_available=item.is_available,
                    prep_time_minutes=item.prep_time_minutes,
                    dietary_flags=item.dietary_flags or [],
                    image_url=image_url,
                    model_3d_url=model_3d_url,
                    video=video_data,
                    variants=[VariantResponse.model_validate(v) for v in item.variants],
                    addons=[AddonResponse.model_validate(a) for a in item.addons if a.is_active],
                )
            )

        formatted_categories.append(
            PublicCategoryWithItems(
                id=cat.id,
                name=cat.name,
                display_order=cat.display_order,
                image_url=cat.image_url,
                items=items_list,
            )
        )

    # Extract cafe owner's promo/ads banners from restaurant settings
    settings = restaurant.settings or {}
    raw_banners = settings.get("promo_banners", [])
    active_banners: List[PromoBanner] = []
    for b in raw_banners:
        if b.get("is_active", True):
            try:
                active_banners.append(PromoBanner(**b))
            except Exception:
                pass

    if not active_banners:
        active_banners = [
            PromoBanner(
                id="default-b1",
                title="Flat 20% OFF",
                subtitle="On all Woodfired Neapolitan Pizzas today!",
                badge="SPECIAL OFFER 🔥",
                code="PIZZA20",
                image_url="https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80",
                bg_gradient="from-[#8C6057] to-[#5C5346]",
                target_category="Pizzas",
                is_active=True,
            ),
            PromoBanner(
                id="default-b2",
                title="Buy 1 Get 1 Free",
                subtitle="Cool off with Mango Shakes & Cold Brews",
                badge="HAPPY HOURS 🍹",
                code="BOGO",
                image_url="https://images.unsplash.com/photo-1546173159-315724a31696?w=800&q=80",
                bg_gradient="from-[#5C5346] to-[#3D5A38]",
                target_category="Shakes",
                is_active=True,
            ),
            PromoBanner(
                id="default-b3",
                title="Chef's Special Combo",
                subtitle="Artisan Feast with complimentary dessert",
                badge="WEEKEND DELIGHT ✨",
                code="CHEFCOMBO",
                image_url="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&q=80",
                bg_gradient="from-[#70483F] to-[#8C6057]",
                target_category="All",
                is_active=True,
            ),
        ]

    response = PublicMenuResponse(
        restaurant_id=restaurant.id,
        restaurant_name=restaurant.name,
        restaurant_slug=restaurant.slug,
        currency=restaurant.currency,
        categories=formatted_categories,
        banners=active_banners,
    )
    _PUBLIC_MENU_CACHE[cache_key] = (now, response)
    return response



@router.get("/tables/{qr_token}/context", response_model=TablePublicContext)
async def get_table_public_context(
    qr_token: str,
):
    """
    Public QR resolution endpoint with sub-millisecond in-memory caching.
    When a customer scans a table QR code, this endpoint resolves the restaurant
    identity, currency, table context, and preloads the complete menu in a single call.
    Rejects inactive tables or suspended restaurants.
    """
    now = time.time()
    if qr_token in _TABLE_CONTEXT_CACHE:
        cached_time, cached_ctx = _TABLE_CONTEXT_CACHE[qr_token]
        if now - cached_time < MENU_CACHE_TTL_SECONDS:
            return cached_ctx

    async with AsyncSessionLocal() as db:
        query = (
            select(RestaurantTable)
            .options(joinedload(RestaurantTable.restaurant))
            .where(RestaurantTable.qr_token == qr_token)
        )
        result = await db.execute(query)
        table = result.scalar_one_or_none()

        if not table:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Invalid QR Code: Table not found",
            )

        if not table.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This table is currently inactive. Please contact restaurant staff.",
            )

        restaurant = table.restaurant
        if not restaurant or restaurant.status != RestaurantStatus.ACTIVE:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Restaurant is not currently active.",
            )

        # Preload full menu so the client receives everything in a single round trip
        menu = await build_public_menu_for_restaurant(restaurant, db)

        context = TablePublicContext(
            restaurant_id=restaurant.id,
            restaurant_name=restaurant.name,
            restaurant_slug=restaurant.slug,
            currency=restaurant.currency,
            table_id=table.id,
            table_number=table.table_number,
            qr_token=table.qr_token,
            menu=menu,
        )
        _TABLE_CONTEXT_CACHE[qr_token] = (now, context)
        return context


@router.get("/restaurants/{slug}/menu", response_model=PublicMenuResponse)
async def get_public_menu(
    slug: str,
):
    """
    Public restaurant menu endpoint with in-memory caching.
    Returns categories, items, prices in minor units, 3D GLB model URLs,
    and embedded preparation videos (Instagram/YouTube).
    """
    cache_key = f"slug_{slug}"
    now = time.time()
    if cache_key in _PUBLIC_MENU_CACHE:
        cached_time, cached_val = _PUBLIC_MENU_CACHE[cache_key]
        if now - cached_time < MENU_CACHE_TTL_SECONDS:
            return cached_val

    async with AsyncSessionLocal() as db:
        rest_result = await db.execute(
            select(Restaurant).where(
                Restaurant.slug == slug,
                Restaurant.status == RestaurantStatus.ACTIVE,
            )
        )
        restaurant = rest_result.scalar_one_or_none()
        if not restaurant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Restaurant '{slug}' not found or currently inactive",
            )

        resp = await build_public_menu_for_restaurant(restaurant, db)
        _PUBLIC_MENU_CACHE[cache_key] = (now, resp)
        return resp


# ==============================================================================
# Public Order Endpoints (Diner QR Ordering)
# ==============================================================================

def format_order_to_response(order) -> OrderResponse:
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
        formatted_subtotal=format_currency_amount(order.subtotal_minor, order.currency),
        tax_minor=order.tax_minor,
        formatted_tax=format_currency_amount(order.tax_minor, order.currency),
        total_minor=order.total_minor,
        formatted_total=format_currency_amount(order.total_minor, order.currency),
        paid_minor=paid_minor,
        formatted_paid=format_currency_amount(paid_minor, order.currency),
        remaining_balance_minor=remaining_balance_minor,
        formatted_remaining_balance=format_currency_amount(remaining_balance_minor, order.currency),
        special_instructions=order.special_instructions,
        customer_name=order.customer_name,
        customer_phone=order.customer_phone,
        items=[
            OrderItemResponse(
                id=item.id,
                menu_item_id=item.menu_item_id,
                item_name_snapshot=item.item_name_snapshot,
                unit_price_snapshot_minor=item.unit_price_snapshot_minor,
                formatted_unit_price=format_currency_amount(item.unit_price_snapshot_minor, order.currency),
                quantity=item.quantity,
                options_snapshot=item.options_snapshot,
                line_total_minor=item.line_total_minor,
                formatted_line_total=format_currency_amount(item.line_total_minor, order.currency),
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


@router.post("/orders/preview", response_model=OrderPreviewResponse)
async def preview_order(
    payload: OrderPreviewRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Real-time price preview for the cart.
    Server calculates true subtotal, tax, and total based on current database prices.
    """
    # 1. Resolve Table & Restaurant
    table_query = (
        select(RestaurantTable)
        .options(selectinload(RestaurantTable.restaurant))
        .where(RestaurantTable.qr_token == payload.qr_token)
    )
    res = await db.execute(table_query)
    table = res.scalar_one_or_none()
    if not table or not table.is_active or not table.restaurant:
        raise HTTPException(status_code=400, detail="Invalid or inactive table QR token")

    from services.api.app.services.order_service import calculate_and_snapshot_items

    _, subtotal_minor, tax_minor, total_minor = await calculate_and_snapshot_items(
        restaurant_id=table.restaurant_id,
        items_in=payload.items,
        db=db,
    )

    currency = table.restaurant.currency or "INR"
    return OrderPreviewResponse(
        currency=currency,
        subtotal_minor=subtotal_minor,
        formatted_subtotal=format_currency_amount(subtotal_minor, currency),
        tax_minor=tax_minor,
        formatted_tax=format_currency_amount(tax_minor, currency),
        total_minor=total_minor,
        formatted_total=format_currency_amount(total_minor, currency),
        items_count=sum(i.quantity for i in payload.items),
    )


import time

# Rate limiting tracker for public QR order submissions: qr_token -> list of timestamps
_ORDER_RATE_LIMITS: dict[str, list[float]] = {}
MAX_ORDERS_PER_WINDOW = 5
ORDER_WINDOW_SECONDS = 60.0


def check_order_rate_limit(qr_token: str) -> None:
    now = time.time()
    # Prune expired keys to prevent memory exhaustion
    expired_keys = [k for k, v in _ORDER_RATE_LIMITS.items() if not v or (now - v[-1] > ORDER_WINDOW_SECONDS)]
    for k in expired_keys:
        _ORDER_RATE_LIMITS.pop(k, None)

    attempts = [t for t in _ORDER_RATE_LIMITS.get(qr_token, []) if now - t < ORDER_WINDOW_SECONDS]
    if len(attempts) >= MAX_ORDERS_PER_WINDOW:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Order rate limit exceeded. Please wait a moment before placing another order.",
        )
    attempts.append(now)
    _ORDER_RATE_LIMITS[qr_token] = attempts


@router.post("/orders", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def submit_public_order(
    payload: OrderSubmitPublic,
    db: AsyncSession = Depends(get_db),
):
    """
    Idempotent, atomic public order submission from table QR code.
    Protected with per-table rate limiting to prevent spam/denial of service.
    Client prices are completely ignored and calculated strictly on server.
    """
    check_order_rate_limit(payload.qr_token)

    # 1. Resolve Table & Restaurant
    table_query = (
        select(RestaurantTable)
        .options(selectinload(RestaurantTable.restaurant))
        .where(RestaurantTable.qr_token == payload.qr_token)
    )
    res = await db.execute(table_query)
    table = res.scalar_one_or_none()
    if not table or not table.is_active or not table.restaurant:
        raise HTTPException(status_code=400, detail="Invalid or inactive table QR token")
    if table.restaurant.status != RestaurantStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="Restaurant is not currently accepting orders")

    from services.api.app.services.order_service import create_order_atomic
    from services.api.app.models.order import OrderSource

    order = await create_order_atomic(
        restaurant_id=table.restaurant_id,
        currency=table.restaurant.currency or "INR",
        source=OrderSource.QR,
        items_in=payload.items,
        table_id=table.id,
        special_instructions=payload.special_instructions,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone,
        idempotency_key=payload.idempotency_key,
        changed_by_actor=f"DINER_TABLE_{table.table_number}",
        db=db,
    )
    order.table = table
    from services.api.app.websocket.manager import ws_manager

    order_response = format_order_to_response(order)

    # Persist-Before-Publish: Broadcast to all staff/kitchen screens subscribed to this restaurant
    await ws_manager.broadcast_to_restaurant(
        str(table.restaurant_id),
        "ORDER_CREATED",
        order_response.model_dump(mode="json"),
    )

    return order_response


@router.get("/orders/{public_order_token}", response_model=OrderResponse)
async def get_public_order_tracking(
    public_order_token: str,
    db: AsyncSession = Depends(get_db),
):
    """
    Public order tracking endpoint for diner live status screen.
    Uses cryptographically unguessable public order token.
    """
    from services.api.app.models.order import Order

    query = (
        select(Order)
        .options(
            selectinload(Order.items),
            selectinload(Order.status_history),
            selectinload(Order.table),
            selectinload(Order.payments),
        )
        .where(Order.public_order_token == public_order_token)
    )
    result = await db.execute(query)
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    return format_order_to_response(order)

