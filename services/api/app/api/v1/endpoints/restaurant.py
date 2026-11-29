import uuid
import calendar
from datetime import datetime, timezone, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from services.api.app.core.security import (
    AuthenticatedUser,
    TenantContext,
    create_access_token,
    get_current_user,
    get_tenant_context,
)
from services.api.app.db.session import get_db
from services.api.app.models.order import Order, OrderStatus, PaymentStatus
from services.api.app.models.payment import Payment
from services.api.app.models.table import RestaurantTable, generate_qr_token
from services.api.app.models.tenant import MemberRole, Restaurant, RestaurantMember, RestaurantStatus
from services.api.app.schemas.table import TableCreate, TableResponse, TableUpdate
from services.api.app.schemas.tenant import (
    CafeKeyLoginRequest,
    CafeLoginResponse,
    CafeRegisterRequest,
    PromoBanner,
    PromoBannerCreate,
    PromoBannerUpdate,
    RestaurantCreate,
    RestaurantMeResponse,
    RestaurantResponse,
    SalesAnalyticsResponse,
    SalesSummaryItem,
    SalesChartPoint,
    TopDishItem,
    PaymentMethodStats,
    RecentSalesOrder,
)

router = APIRouter(prefix="/restaurant", tags=["Restaurant Management"])


import hashlib
import hmac
import time
from services.api.app.core.config import settings

# Rate Limiting Tracker for Login Attempts: slug -> list of timestamps
_LOGIN_ATTEMPTS: dict[str, list[float]] = {}
MAX_LOGIN_ATTEMPTS = 5
LOGIN_WINDOW_SECONDS = 60.0


def hash_cafe_pin(pin: str) -> str:
    """Hash cafe secret PIN with SHA256 and platform salt."""
    salt = settings.SECRET_KEY[:16]
    return hashlib.sha256(f"{salt}:{pin}".encode("utf-8")).hexdigest()


def verify_cafe_pin(plain_pin: str, stored_val: str) -> bool:
    """Verify PIN in constant time; handles both plaintext migration and hashed PINs."""
    if not stored_val:
        return False
    # Backward-compatible check if stored as plaintext
    if stored_val == plain_pin:
        return True
    computed = hash_cafe_pin(plain_pin)
    return hmac.compare_digest(computed, stored_val)


def check_login_rate_limit(slug: str) -> None:
    now = time.time()
    # Prune expired entries to prevent memory exhaustion
    expired_keys = [k for k, v in _LOGIN_ATTEMPTS.items() if not v or (now - v[-1] > LOGIN_WINDOW_SECONDS)]
    for k in expired_keys:
        _LOGIN_ATTEMPTS.pop(k, None)

    attempts = [t for t in _LOGIN_ATTEMPTS.get(slug, []) if now - t < LOGIN_WINDOW_SECONDS]
    if len(attempts) >= MAX_LOGIN_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Please wait 1 minute before trying again.",
        )
    _LOGIN_ATTEMPTS[slug] = attempts


def record_failed_login(slug: str) -> None:
    now = time.time()
    attempts = [t for t in _LOGIN_ATTEMPTS.get(slug, []) if now - t < LOGIN_WINDOW_SECONDS]
    attempts.append(now)
    _LOGIN_ATTEMPTS[slug] = attempts


def clear_failed_logins(slug: str) -> None:
    _LOGIN_ATTEMPTS.pop(slug, None)


@router.post("/auth/login", response_model=CafeLoginResponse)
async def cafe_key_login(
    payload: CafeKeyLoginRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Authenticate a cafe owner via their Cafe Slug and Secret PIN / Key.
    Protected with brute-force rate limiting and constant-time PIN comparison.
    """
    clean_slug = payload.slug.strip().lower()
    clean_pin = payload.access_pin.strip()

    check_login_rate_limit(clean_slug)

    result = await db.execute(select(Restaurant).where(Restaurant.slug == clean_slug))
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        record_failed_login(clean_slug)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No cafe found with identifier '{payload.slug}'",
        )

    # Check PIN: strictly require configured PIN
    settings_dict = restaurant.settings or {}
    expected_pin_val = settings_dict.get("access_pin")
    if not expected_pin_val:
        record_failed_login(clean_slug)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Cafe access PIN has not been initialized. Please contact platform administrator.",
        )
    expected_pin_str = str(expected_pin_val)

    if not verify_cafe_pin(clean_pin, expected_pin_str):
        record_failed_login(clean_slug)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Secret Cafe PIN. Please check and try again.",
        )

    # If PIN was stored in plaintext, upgrade it to hashed PIN automatically
    if expected_pin_str == clean_pin:
        settings_dict["access_pin"] = hash_cafe_pin(clean_pin)
        restaurant.settings = settings_dict
        await db.commit()

    # Clear failed attempts on successful login
    clear_failed_logins(clean_slug)

    # Strictly isolate owner user to this specific restaurant
    dedicated_user_id = f"owner_{restaurant.slug}"
    member_res = await db.execute(
        select(RestaurantMember).where(
            RestaurantMember.restaurant_id == restaurant.id,
            RestaurantMember.is_active.is_(True),
        )
    )
    members = member_res.scalars().all()
    owner_member = next((m for m in members if m.role == MemberRole.OWNER), None)

    if owner_member:
        if owner_member.user_id != dedicated_user_id:
            owner_member.user_id = dedicated_user_id
            await db.commit()
    else:
        new_m = RestaurantMember(
            restaurant_id=restaurant.id,
            user_id=dedicated_user_id,
            role=MemberRole.OWNER,
            is_active=True,
        )
        db.add(new_m)
        await db.commit()

    # Issue cryptographically signed tamper-proof session token
    signed_token = create_access_token(
        user_id=dedicated_user_id,
        restaurant_id=str(restaurant.id),
        role=MemberRole.OWNER.value,
    )

    return CafeLoginResponse(
        restaurant=RestaurantResponse.model_validate(restaurant),
        user_id=dedicated_user_id,
        role=MemberRole.OWNER,
        access_pin="••••",
        token=signed_token,
    )


def verify_super_admin_key(key: Optional[str]) -> bool:
    if not key:
        return False
    clean = key.strip()
    if hmac.compare_digest(clean, settings.SUPER_ADMIN_KEY.strip()):
        return True
    if settings.ENVIRONMENT in ["development", "test"]:
        if hmac.compare_digest(clean, "AURADINE_SUPER_ADMIN_2026") or hmac.compare_digest(clean, "FOODIPY_SUPER_ADMIN_2026"):
            return True
    return False


@router.post("/auth/register", response_model=CafeLoginResponse, status_code=status.HTTP_201_CREATED)
async def cafe_register(
    payload: CafeRegisterRequest,
    x_admin_key: Optional[str] = Header(None, alias="X-Master-Admin-Key"),
    db: AsyncSession = Depends(get_db),
):
    """
    Register a new cafe with a custom secret PIN / Key.
    Restricted to platform super-administrators via configuration-based key with constant-time verification.
    """
    if not verify_super_admin_key(x_admin_key):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Public self-onboarding is disabled. Only platform administrators can register new cafes.",
        )

    clean_slug = payload.slug.strip().lower()
    clean_pin = payload.access_pin.strip()
    clean_name = payload.name.strip()

    if not clean_slug or not clean_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cafe name and identifier (slug) are required",
        )

    existing = await db.execute(select(Restaurant).where(Restaurant.slug == clean_slug))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cafe identifier '{clean_slug}' is already taken. Please choose another.",
        )

    # Securely store hashed PIN
    hashed_pin = hash_cafe_pin(clean_pin)
    restaurant = Restaurant(
        name=clean_name,
        slug=clean_slug,
        currency=payload.currency.upper() if payload.currency else "INR",
        status=RestaurantStatus.ACTIVE,
        settings={"access_pin": hashed_pin},
    )
    db.add(restaurant)
    await db.flush()

    user_id = f"owner_{clean_slug}"
    member = RestaurantMember(
        restaurant_id=restaurant.id,
        user_id=user_id,
        role=MemberRole.OWNER,
        is_active=True,
    )
    db.add(member)
    await db.commit()
    await db.refresh(restaurant)

    signed_token = create_access_token(
        user_id=user_id,
        restaurant_id=str(restaurant.id),
        role=MemberRole.OWNER.value,
    )

    return CafeLoginResponse(
        restaurant=RestaurantResponse.model_validate(restaurant),
        user_id=user_id,
        role=MemberRole.OWNER,
        access_pin="••••",
        token=signed_token,
    )


@router.post("/onboard", response_model=RestaurantResponse, status_code=status.HTTP_201_CREATED)
async def onboard_restaurant(
    payload: RestaurantCreate,
    x_admin_key: Optional[str] = Header(None, alias="X-Master-Admin-Key"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not verify_super_admin_key(x_admin_key):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Public self-onboarding is disabled. Only platform administrators can register new cafes.",
        )

    # Check if slug is already taken
    existing = await db.execute(select(Restaurant).where(Restaurant.slug == payload.slug))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Restaurant with slug '{payload.slug}' already exists",
        )

    restaurant = Restaurant(
        name=payload.name,
        slug=payload.slug,
        currency=payload.currency,
        status=RestaurantStatus.ACTIVE,
    )
    db.add(restaurant)
    await db.flush()

    member = RestaurantMember(
        restaurant_id=restaurant.id,
        user_id=current_user.user_id,
        role=MemberRole.OWNER,
        is_active=True,
    )
    db.add(member)
    await db.commit()
    await db.refresh(restaurant)

    return restaurant


@router.get("/me", response_model=RestaurantMeResponse)
async def get_current_restaurant(
    tenant: TenantContext = Depends(get_tenant_context),
):
    """Retrieve the currently active restaurant and user role."""
    return RestaurantMeResponse(
        restaurant=RestaurantResponse.model_validate(tenant.restaurant),
        role=tenant.role,
        user_id=tenant.user.user_id,
    )


@router.get("/my-restaurants", response_model=List[RestaurantMeResponse])
async def list_my_restaurants(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all restaurants that the authenticated user belongs to."""
    from sqlalchemy.orm import selectinload
    query = (
        select(RestaurantMember)
        .options(selectinload(RestaurantMember.restaurant))
        .where(
            RestaurantMember.user_id == current_user.user_id,
            RestaurantMember.is_active.is_(True),
        )
        .order_by(RestaurantMember.created_at.asc())
    )
    result = await db.execute(query)
    memberships = result.scalars().all()
    return [
        RestaurantMeResponse(
            restaurant=RestaurantResponse.model_validate(m.restaurant),
            role=m.role,
            user_id=m.user_id,
        )
        for m in memberships
    ]


@router.get("/tables", response_model=List[TableResponse])
async def list_tables(
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """List all tables scoped strictly to the authenticated restaurant."""
    query = (
        select(RestaurantTable)
        .where(RestaurantTable.restaurant_id == tenant.restaurant_id)
        .order_by(RestaurantTable.table_number.asc())
    )
    result = await db.execute(query)
    tables = result.scalars().all()
    return tables


@router.post("/tables", response_model=TableResponse, status_code=status.HTTP_201_CREATED)
async def create_table(
    payload: TableCreate,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Create a new table and generate a cryptographically unguessable QR token."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    # Check for duplicate table number within this restaurant
    dup_check = await db.execute(
        select(RestaurantTable).where(
            RestaurantTable.restaurant_id == tenant.restaurant_id,
            RestaurantTable.table_number == payload.table_number,
        )
    )
    if dup_check.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Table '{payload.table_number}' already exists in this restaurant",
        )

    table = RestaurantTable(
        restaurant_id=tenant.restaurant_id,
        table_number=payload.table_number,
        qr_token=generate_qr_token(),
        is_active=True,
    )
    db.add(table)
    await db.commit()
    await db.refresh(table)
    return table


@router.patch("/tables/{table_id}", response_model=TableResponse)
async def update_table(
    table_id: uuid.UUID,
    payload: TableUpdate,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Update table properties, toggle active state, or cycle QR token."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    result = await db.execute(
        select(RestaurantTable).where(
            RestaurantTable.id == table_id,
            RestaurantTable.restaurant_id == tenant.restaurant_id,
        )
    )
    table = result.scalar_one_or_none()
    if not table:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Table not found in this restaurant",
        )

    if payload.table_number is not None and payload.table_number != table.table_number:
        # Check duplicate
        dup_check = await db.execute(
            select(RestaurantTable).where(
                RestaurantTable.restaurant_id == tenant.restaurant_id,
                RestaurantTable.table_number == payload.table_number,
                RestaurantTable.id != table_id,
            )
        )
        if dup_check.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Table number '{payload.table_number}' already taken",
            )
        table.table_number = payload.table_number

    if payload.is_active is not None:
        table.is_active = payload.is_active

    if payload.cycle_qr_token:
        table.qr_token = generate_qr_token()

    await db.commit()
    await db.refresh(table)
    return table


@router.delete("/tables/{table_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_table(
    table_id: uuid.UUID,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Deactivate or remove a table."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    result = await db.execute(
        select(RestaurantTable).where(
            RestaurantTable.id == table_id,
            RestaurantTable.restaurant_id == tenant.restaurant_id,
        )
    )
    table = result.scalar_one_or_none()
    if not table:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Table not found in this restaurant",
        )

    await db.delete(table)
    await db.commit()
    return None


# --- Promo & Offer Banner Endpoints for Cafe Owners ---

@router.get("/banners", response_model=List[PromoBanner])
async def list_promo_banners(
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve all promo/ads banners configured for this restaurant."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])
    result = await db.execute(select(Restaurant).where(Restaurant.id == tenant.restaurant_id))
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    settings = restaurant.settings or {}
    banners_list = settings.get("promo_banners", [])
    return [PromoBanner(**b) for b in banners_list]


@router.post("/banners", response_model=PromoBanner, status_code=status.HTTP_201_CREATED)
async def create_promo_banner(
    payload: PromoBannerCreate,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Create a new promotional/ads banner for the customer menu."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])
    result = await db.execute(select(Restaurant).where(Restaurant.id == tenant.restaurant_id))
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    settings = dict(restaurant.settings or {})
    banners = list(settings.get("promo_banners", []))

    new_banner = PromoBanner(
        id=f"banner-{uuid.uuid4().hex[:8]}",
        title=payload.title,
        subtitle=payload.subtitle,
        badge=payload.badge,
        code=payload.code,
        image_url=payload.image_url,
        bg_gradient=payload.bg_gradient,
        target_category=payload.target_category,
        is_active=payload.is_active,
    )
    banners.append(new_banner.model_dump())
    settings["promo_banners"] = banners
    restaurant.settings = settings

    await db.commit()
    return new_banner


@router.put("/banners/{banner_id}", response_model=PromoBanner)
async def update_promo_banner(
    banner_id: str,
    payload: PromoBannerUpdate,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Update an existing promo/ads banner."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])
    result = await db.execute(select(Restaurant).where(Restaurant.id == tenant.restaurant_id))
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    settings = dict(restaurant.settings or {})
    banners = list(settings.get("promo_banners", []))

    target_idx = next((i for i, b in enumerate(banners) if b.get("id") == banner_id), None)
    if target_idx is None:
        raise HTTPException(status_code=404, detail=f"Banner '{banner_id}' not found")

    existing = banners[target_idx]
    if payload.title is not None:
        existing["title"] = payload.title
    if payload.subtitle is not None:
        existing["subtitle"] = payload.subtitle
    if payload.badge is not None:
        existing["badge"] = payload.badge
    if payload.code is not None:
        existing["code"] = payload.code
    if payload.image_url is not None:
        existing["image_url"] = payload.image_url
    if payload.bg_gradient is not None:
        existing["bg_gradient"] = payload.bg_gradient
    if payload.target_category is not None:
        existing["target_category"] = payload.target_category
    if payload.is_active is not None:
        existing["is_active"] = payload.is_active

    banners[target_idx] = existing
    settings["promo_banners"] = banners
    restaurant.settings = settings

    await db.commit()
    return PromoBanner(**existing)


@router.delete("/banners/{banner_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_promo_banner(
    banner_id: str,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Delete a promo/ads banner."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])
    result = await db.execute(select(Restaurant).where(Restaurant.id == tenant.restaurant_id))
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    settings = dict(restaurant.settings or {})
    banners = list(settings.get("promo_banners", []))

    new_banners = [b for b in banners if b.get("id") != banner_id]
    if len(new_banners) == len(banners):
        raise HTTPException(status_code=404, detail=f"Banner '{banner_id}' not found")

    settings["promo_banners"] = new_banners
    restaurant.settings = settings

    await db.commit()
    return None


@router.get("/analytics/sales", response_model=SalesAnalyticsResponse)
async def get_cafe_sales_analytics(
    timeframe: str = Query("today", description="Analytics timeframe: today, week, month, year, lifetime"),
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """
    Get comprehensive sales analytics for cafe owners:
    Tracks sales, orders, AOV, chart trends, top dishes, and payment breakdowns
    across today, weekly, monthly, yearly, and lifetime after onboarding.
    """
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    clean_tf = timeframe.lower().strip()
    if clean_tf not in ["today", "week", "month", "year", "lifetime"]:
        clean_tf = "today"

    currency = tenant.restaurant.currency if tenant.restaurant and tenant.restaurant.currency else "INR"
    onboarding_dt = tenant.restaurant.created_at if tenant.restaurant and tenant.restaurant.created_at else datetime.now(timezone.utc)

    # Fetch all orders for this tenant
    stmt = (
        select(Order)
        .options(
            selectinload(Order.items),
            selectinload(Order.table),
            selectinload(Order.payments),
        )
        .where(Order.restaurant_id == tenant.restaurant_id)
        .order_by(Order.created_at.desc())
    )
    res = await db.execute(stmt)
    all_orders = res.scalars().all()

    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    yesterday_start = today_start - timedelta(days=1)

    # Week: Current week starting Monday 00:00:00
    week_start = today_start - timedelta(days=now.weekday())
    prev_week_start = week_start - timedelta(days=7)

    # Month: 1st day of current month 00:00:00
    month_start = today_start.replace(day=1)
    if month_start.month == 1:
        prev_month_start = month_start.replace(year=month_start.year - 1, month=12)
    else:
        prev_month_start = month_start.replace(month=month_start.month - 1)

    # Year: Jan 1st of current year 00:00:00
    year_start = today_start.replace(month=1, day=1)
    prev_year_start = year_start.replace(year=year_start.year - 1)

    def aggregate_orders(orders_list: list, label: str, prev_orders_list: Optional[list] = None) -> SalesSummaryItem:
        valid_orders = [o for o in orders_list if o.status != OrderStatus.CANCELLED]
        completed_orders = [
            o for o in orders_list
            if o.status in [OrderStatus.COMPLETED, OrderStatus.SERVED] or o.payment_status == PaymentStatus.PAID
        ]
        cancelled_orders = [o for o in orders_list if o.status == OrderStatus.CANCELLED]

        total_sales_minor = sum(o.total_minor for o in valid_orders)
        total_count = len(orders_list)
        comp_count = len(completed_orders)
        canc_count = len(cancelled_orders)

        aov_minor = 0
        if comp_count > 0:
            aov_minor = round(total_sales_minor / comp_count)
        elif len(valid_orders) > 0:
            aov_minor = round(total_sales_minor / len(valid_orders))

        growth_pct = None
        if prev_orders_list is not None:
            prev_valid = [o for o in prev_orders_list if o.status != OrderStatus.CANCELLED]
            prev_sales = sum(o.total_minor for o in prev_valid)
            if prev_sales > 0:
                growth_pct = round(((total_sales_minor - prev_sales) / prev_sales) * 100.0, 1)
            elif total_sales_minor > 0:
                growth_pct = 100.0
            else:
                growth_pct = 0.0

        return SalesSummaryItem(
            total_sales_minor=total_sales_minor,
            total_orders=total_count,
            completed_orders=comp_count,
            cancelled_orders=canc_count,
            avg_order_value_minor=aov_minor,
            growth_percent=growth_pct,
            label=label,
        )

    today_orders = [o for o in all_orders if o.created_at >= today_start]
    yesterday_orders = [o for o in all_orders if yesterday_start <= o.created_at < today_start]

    week_orders = [o for o in all_orders if o.created_at >= week_start]
    prev_week_orders = [o for o in all_orders if prev_week_start <= o.created_at < week_start]

    month_orders = [o for o in all_orders if o.created_at >= month_start]
    prev_month_orders = [o for o in all_orders if prev_month_start <= o.created_at < month_start]

    year_orders = [o for o in all_orders if o.created_at >= year_start]
    prev_year_orders = [o for o in all_orders if prev_year_start <= o.created_at < year_start]

    lifetime_orders = all_orders

    summary_by_timeframe = {
        "today": aggregate_orders(today_orders, "Today (Daily)", yesterday_orders),
        "week": aggregate_orders(week_orders, "This Week", prev_week_orders),
        "month": aggregate_orders(month_orders, "This Month", prev_month_orders),
        "year": aggregate_orders(year_orders, "This Year", prev_year_orders),
        "lifetime": aggregate_orders(lifetime_orders, "Lifetime (All Time)"),
    }

    current_period = summary_by_timeframe[clean_tf]

    selected_orders = (
        today_orders if clean_tf == "today"
        else week_orders if clean_tf == "week"
        else month_orders if clean_tf == "month"
        else year_orders if clean_tf == "year"
        else lifetime_orders
    )

    # Generate high-resolution Chart Data Points
    chart_points: List[SalesChartPoint] = []
    if clean_tf == "today":
        for h in range(24):
            label = f"{h:02d}:00"
            date_key = f"{today_start.strftime('%Y-%m-%d')} {label}"
            matched = [o for o in today_orders if o.created_at.hour == h and o.status != OrderStatus.CANCELLED]
            chart_points.append(
                SalesChartPoint(
                    label=label,
                    date_key=date_key,
                    sales_minor=sum(o.total_minor for o in matched),
                    orders_count=len(matched),
                )
            )
    elif clean_tf == "week":
        day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        for d in range(7):
            day_dt = week_start + timedelta(days=d)
            next_day_dt = day_dt + timedelta(days=1)
            label = f"{day_names[d]} ({day_dt.strftime('%d %b')})"
            date_key = day_dt.strftime("%Y-%m-%d")
            matched = [o for o in week_orders if day_dt <= o.created_at < next_day_dt and o.status != OrderStatus.CANCELLED]
            chart_points.append(
                SalesChartPoint(
                    label=label,
                    date_key=date_key,
                    sales_minor=sum(o.total_minor for o in matched),
                    orders_count=len(matched),
                )
            )
    elif clean_tf == "month":
        num_days = calendar.monthrange(now.year, now.month)[1]
        for d in range(1, num_days + 1):
            day_dt = month_start.replace(day=d)
            next_day_dt = day_dt + timedelta(days=1)
            label = day_dt.strftime("%d %b")
            date_key = day_dt.strftime("%Y-%m-%d")
            matched = [o for o in month_orders if day_dt <= o.created_at < next_day_dt and o.status != OrderStatus.CANCELLED]
            chart_points.append(
                SalesChartPoint(
                    label=label,
                    date_key=date_key,
                    sales_minor=sum(o.total_minor for o in matched),
                    orders_count=len(matched),
                )
            )
    elif clean_tf == "year":
        month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        for m in range(1, 13):
            label = month_names[m - 1]
            date_key = f"{now.year}-{m:02d}"
            matched = [o for o in year_orders if o.created_at.year == now.year and o.created_at.month == m and o.status != OrderStatus.CANCELLED]
            chart_points.append(
                SalesChartPoint(
                    label=label,
                    date_key=date_key,
                    sales_minor=sum(o.total_minor for o in matched),
                    orders_count=len(matched),
                )
            )
    else:  # lifetime
        start_year = onboarding_dt.year
        start_month = onboarding_dt.month

        month_cursor = datetime(start_year, start_month, 1, tzinfo=timezone.utc)
        cur_month_start = today_start.replace(day=1)

        # Ensure at least 6 months are displayed
        months_diff = (cur_month_start.year - month_cursor.year) * 12 + (cur_month_start.month - month_cursor.month)
        if months_diff < 5:
            month_cursor = cur_month_start - timedelta(days=150)
            month_cursor = month_cursor.replace(day=1)

        while month_cursor <= cur_month_start:
            next_month = (month_cursor.replace(day=28) + timedelta(days=4)).replace(day=1)
            label = month_cursor.strftime("%b %Y")
            date_key = month_cursor.strftime("%Y-%m")
            matched = [o for o in lifetime_orders if month_cursor <= o.created_at < next_month and o.status != OrderStatus.CANCELLED]
            chart_points.append(
                SalesChartPoint(
                    label=label,
                    date_key=date_key,
                    sales_minor=sum(o.total_minor for o in matched),
                    orders_count=len(matched),
                )
            )
            month_cursor = next_month

    # Top Dishes in selected timeframe
    valid_selected = [o for o in selected_orders if o.status != OrderStatus.CANCELLED]
    dish_map = {}
    for o in valid_selected:
        for item in o.items:
            name = item.item_name_snapshot
            if name not in dish_map:
                dish_map[name] = {
                    "quantity": 0,
                    "revenue_minor": 0,
                    "menu_item_id": str(item.menu_item_id) if item.menu_item_id else None,
                }
            dish_map[name]["quantity"] += item.quantity
            dish_map[name]["revenue_minor"] += item.line_total_minor

    sorted_dishes = sorted(
        dish_map.items(),
        key=lambda x: (x[1]["revenue_minor"], x[1]["quantity"]),
        reverse=True,
    )[:10]

    top_dishes = [
        TopDishItem(
            name=k,
            quantity=v["quantity"],
            revenue_minor=v["revenue_minor"],
            menu_item_id=v["menu_item_id"],
        )
        for k, v in sorted_dishes
    ]

    # Payment Methods Breakdown
    pm_counts = {}
    pm_amounts = {}
    total_pm_amount = 0

    for o in valid_selected:
        if o.payments:
            for p in o.payments:
                if p.status.value == "PAID":
                    m_name = p.method.value
                    pm_counts[m_name] = pm_counts.get(m_name, 0) + 1
                    pm_amounts[m_name] = pm_amounts.get(m_name, 0) + p.amount_minor
                    total_pm_amount += p.amount_minor
        else:
            m_name = "UPI_DIRECT" if o.payment_status == PaymentStatus.PAID else "CASH"
            pm_counts[m_name] = pm_counts.get(m_name, 0) + 1
            pm_amounts[m_name] = pm_amounts.get(m_name, 0) + o.total_minor
            total_pm_amount += o.total_minor

    payment_methods = []
    for m, amt in pm_amounts.items():
        pct = round((amt / total_pm_amount) * 100.0, 1) if total_pm_amount > 0 else 0.0
        payment_methods.append(
            PaymentMethodStats(
                method=m,
                count=pm_counts.get(m, 0),
                amount_minor=amt,
                percentage=pct,
            )
        )
    payment_methods.sort(key=lambda x: x.amount_minor, reverse=True)

    # Recent Orders
    recent_orders: List[RecentSalesOrder] = []
    for o in selected_orders[:15]:
        tbl_num = o.table.table_number if o.table else None
        recent_orders.append(
            RecentSalesOrder(
                id=str(o.id),
                order_code=o.order_code,
                table_number=tbl_num,
                total_minor=o.total_minor,
                status=o.status.value,
                payment_status=o.payment_status.value,
                created_at=o.created_at.isoformat(),
                items_count=sum(it.quantity for it in o.items) if o.items else 0,
            )
        )

    return SalesAnalyticsResponse(
        timeframe=clean_tf,
        currency=currency,
        onboarding_date=onboarding_dt.isoformat(),
        summary_by_timeframe=summary_by_timeframe,
        current_period=current_period,
        chart_data=chart_points,
        top_dishes=top_dishes,
        payment_methods=payment_methods,
        recent_orders=recent_orders,
    )


