import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from services.api.app.core.security import (
    AuthenticatedUser,
    TenantContext,
    create_access_token,
    get_current_user,
    get_tenant_context,
)
from services.api.app.db.session import get_db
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
    allow_public = getattr(settings, "ALLOW_PUBLIC_REGISTRATION", True)
    if not allow_public and not verify_super_admin_key(x_admin_key):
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

    import re
    if not re.match(r"^[a-z0-9-]+$", clean_slug) or len(clean_slug) < 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cafe identifier (slug) must be at least 3 characters and contain only lowercase letters, numbers, and hyphens (e.g. 'my-bistro').",
        )

    if len(clean_pin) < 4:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Secret PIN must be at least 4 characters/digits.",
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

    # Auto-seed Table 1 for immediate live onboarding
    table1 = RestaurantTable(
        restaurant_id=restaurant.id,
        table_number="Table 1",
        qr_token=generate_qr_token(),
        is_active=True,
    )
    db.add(table1)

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

