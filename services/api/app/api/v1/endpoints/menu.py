import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from services.api.app.api.v1.endpoints.public import invalidate_menu_cache
from services.api.app.core.security import TenantContext, get_tenant_context
from services.api.app.core.video_parser import parse_social_video_url
from services.api.app.db.session import get_db
from services.api.app.models.menu import (
    AssetType,
    MenuCategory,
    MenuItem,
    MenuItemAddon,
    MenuItemAsset,
    MenuItemVariant,
    MenuItemVideo,
)
from services.api.app.models.tenant import MemberRole
from services.api.app.schemas.menu import (
    AssetCreate,
    AssetResponse,
    CategoryCreate,
    CategoryResponse,
    CategoryUpdate,
    MenuItemCreate,
    MenuItemResponse,
    MenuItemUpdate,
    VideoCreate,
    VideoResponse,
)

router = APIRouter(prefix="/restaurant", tags=["Restaurant Menu Management"])


# ==============================================================================
# Categories Management
# ==============================================================================
@router.get("/categories", response_model=List[CategoryResponse])
async def list_categories(
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """List all categories for this restaurant ordered by display order."""
    query = (
        select(MenuCategory)
        .where(MenuCategory.restaurant_id == tenant.restaurant_id)
        .order_by(MenuCategory.display_order.asc(), MenuCategory.name.asc())
    )
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/categories", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
async def create_category(
    payload: CategoryCreate,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Create a new menu category."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    category = MenuCategory(
        restaurant_id=tenant.restaurant_id,
        name=payload.name,
        display_order=payload.display_order,
        is_active=payload.is_active,
        image_url=payload.image_url.strip() if payload.image_url else None,
    )
    db.add(category)
    await db.commit()
    await db.refresh(category)
    invalidate_menu_cache(str(tenant.restaurant_id))
    return category


@router.patch("/categories/{category_id}", response_model=CategoryResponse)
async def update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdate,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Update or toggle category active state."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    result = await db.execute(
        select(MenuCategory).where(
            MenuCategory.id == category_id,
            MenuCategory.restaurant_id == tenant.restaurant_id,
        )
    )
    category = result.scalar_one_or_none()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    if payload.name is not None:
        category.name = payload.name
    if payload.display_order is not None:
        category.display_order = payload.display_order
    if payload.is_active is not None:
        category.is_active = payload.is_active
    if payload.image_url is not None:
        category.image_url = payload.image_url.strip() or None

    await db.commit()
    await db.refresh(category)
    invalidate_menu_cache(str(tenant.restaurant_id))
    return category


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    category_id: uuid.UUID,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Delete a category and its attached items."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    result = await db.execute(
        select(MenuCategory).where(
            MenuCategory.id == category_id,
            MenuCategory.restaurant_id == tenant.restaurant_id,
        )
    )
    category = result.scalar_one_or_none()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    await db.delete(category)
    await db.commit()
    invalidate_menu_cache(str(tenant.restaurant_id))
    return None


# ==============================================================================
# Menu Items Management
# ==============================================================================
@router.get("/menu-items", response_model=List[MenuItemResponse])
async def list_menu_items(
    category_id: Optional[uuid.UUID] = Query(None),
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """List all menu items with their 3D models, photos, videos, and variants."""
    query = (
        select(MenuItem)
        .options(
            selectinload(MenuItem.assets),
            selectinload(MenuItem.videos),
            selectinload(MenuItem.variants),
            selectinload(MenuItem.addons),
        )
        .where(MenuItem.restaurant_id == tenant.restaurant_id)
    )
    if category_id:
        query = query.where(MenuItem.category_id == category_id)

    query = query.order_by(MenuItem.name.asc())
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/menu-items", response_model=MenuItemResponse, status_code=status.HTTP_201_CREATED)
async def create_menu_item(
    payload: MenuItemCreate,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Create a new menu item with pricing in minor units and optional 3D/video links."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    # Verify category belongs to this restaurant
    cat_check = await db.execute(
        select(MenuCategory).where(
            MenuCategory.id == payload.category_id,
            MenuCategory.restaurant_id == tenant.restaurant_id,
        )
    )
    if not cat_check.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Invalid category for this restaurant")

    item = MenuItem(
        restaurant_id=tenant.restaurant_id,
        category_id=payload.category_id,
        name=payload.name,
        description=payload.description,
        price_minor=payload.price_minor,
        currency=payload.currency or tenant.restaurant.currency,
        is_available=payload.is_available,
        prep_time_minutes=payload.prep_time_minutes,
        dietary_flags=payload.dietary_flags or [],
    )
    db.add(item)
    await db.flush()

    # Initial Photo Asset if provided
    if payload.initial_photo_url:
        db.add(
            MenuItemAsset(
                restaurant_id=tenant.restaurant_id,
                menu_item_id=item.id,
                asset_type=AssetType.IMAGE,
                provider_url=payload.initial_photo_url,
            )
        )

    # Initial 3D Model Asset if provided
    if payload.initial_3d_model_url:
        db.add(
            MenuItemAsset(
                restaurant_id=tenant.restaurant_id,
                menu_item_id=item.id,
                asset_type=AssetType.MODEL_3D,
                provider_url=payload.initial_3d_model_url,
            )
        )

    # Initial Instagram or YouTube Video if provided
    if payload.initial_video_url:
        try:
            platform, embed_id = parse_social_video_url(payload.initial_video_url)
            db.add(
                MenuItemVideo(
                    restaurant_id=tenant.restaurant_id,
                    menu_item_id=item.id,
                    platform=platform,
                    source_url=payload.initial_video_url,
                    embed_id=embed_id,
                    is_active=True,
                )
            )
        except ValueError as err:
            raise HTTPException(status_code=400, detail=str(err))

    # Add Variants if provided
    if payload.variants:
        for v in payload.variants:
            db.add(
                MenuItemVariant(
                    menu_item_id=item.id,
                    name=v.name,
                    price_delta_minor=v.price_delta_minor,
                    is_default=v.is_default,
                )
            )

    # Add Addons if provided
    if payload.addons:
        for a in payload.addons:
            db.add(
                MenuItemAddon(
                    menu_item_id=item.id,
                    name=a.name,
                    price_minor=a.price_minor,
                    is_active=a.is_active,
                )
            )

    await db.commit()
    invalidate_menu_cache(str(tenant.restaurant_id))

    # Reload with all relationships
    reloaded = await db.execute(
        select(MenuItem)
        .options(
            selectinload(MenuItem.assets),
            selectinload(MenuItem.videos),
            selectinload(MenuItem.variants),
            selectinload(MenuItem.addons),
        )
        .where(MenuItem.id == item.id)
    )
    return reloaded.scalar_one()


@router.patch("/menu-items/{item_id}", response_model=MenuItemResponse)
async def update_menu_item(
    item_id: uuid.UUID,
    payload: MenuItemUpdate,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Update item details, price, or availability toggle."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    result = await db.execute(
        select(MenuItem)
        .options(
            selectinload(MenuItem.assets),
            selectinload(MenuItem.videos),
            selectinload(MenuItem.variants),
            selectinload(MenuItem.addons),
        )
        .where(
            MenuItem.id == item_id,
            MenuItem.restaurant_id == tenant.restaurant_id,
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")

    if payload.name is not None:
        item.name = payload.name
    if payload.description is not None:
        item.description = payload.description
    if payload.price_minor is not None:
        item.price_minor = payload.price_minor
    if payload.currency is not None:
        item.currency = payload.currency
    if payload.is_available is not None:
        item.is_available = payload.is_available
    if payload.prep_time_minutes is not None:
        item.prep_time_minutes = payload.prep_time_minutes
    if payload.dietary_flags is not None:
        item.dietary_flags = payload.dietary_flags

    await db.commit()
    await db.refresh(item)
    invalidate_menu_cache(str(tenant.restaurant_id))
    return item


@router.delete("/menu-items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_menu_item(
    item_id: uuid.UUID,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Delete a menu item."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    result = await db.execute(
        select(MenuItem).where(
            MenuItem.id == item_id,
            MenuItem.restaurant_id == tenant.restaurant_id,
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")

    await db.delete(item)
    await db.commit()
    invalidate_menu_cache(str(tenant.restaurant_id))
    return None


# ==============================================================================
# 3D Assets & Social Video Endpoints
# ==============================================================================
@router.post("/menu-items/{item_id}/assets", response_model=AssetResponse, status_code=status.HTTP_201_CREATED)
async def attach_asset(
    item_id: uuid.UUID,
    payload: AssetCreate,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Attach a 3D model (.glb) or photo to a menu item."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    item_check = await db.execute(
        select(MenuItem).where(
            MenuItem.id == item_id,
            MenuItem.restaurant_id == tenant.restaurant_id,
        )
    )
    if not item_check.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Menu item not found")

    # If attaching a new dish photo, clean up prior image assets so the new one is immediately primary
    if payload.asset_type == AssetType.IMAGE:
        old_assets = await db.execute(
            select(MenuItemAsset).where(
                MenuItemAsset.menu_item_id == item_id,
                MenuItemAsset.asset_type == AssetType.IMAGE,
            )
        )
        for old in old_assets.scalars().all():
            await db.delete(old)

    asset = MenuItemAsset(
        restaurant_id=tenant.restaurant_id,
        menu_item_id=item_id,
        asset_type=payload.asset_type,
        provider_url=payload.provider_url,
        file_size_bytes=payload.file_size_bytes,
        asset_metadata=payload.asset_metadata,
    )
    db.add(asset)
    await db.commit()
    await db.refresh(asset)
    invalidate_menu_cache(str(tenant.restaurant_id))
    return asset


@router.delete("/menu-items/{item_id}/assets/{asset_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_asset(
    item_id: uuid.UUID,
    asset_id: uuid.UUID,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Remove a media asset from a menu item."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    result = await db.execute(
        select(MenuItemAsset).where(
            MenuItemAsset.id == asset_id,
            MenuItemAsset.menu_item_id == item_id,
            MenuItemAsset.restaurant_id == tenant.restaurant_id,
        )
    )
    asset = result.scalar_one_or_none()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")

    await db.delete(asset)
    await db.commit()
    invalidate_menu_cache(str(tenant.restaurant_id))
    return None


@router.post("/menu-items/{item_id}/videos", response_model=VideoResponse, status_code=status.HTTP_201_CREATED)
async def attach_social_video(
    item_id: uuid.UUID,
    payload: VideoCreate,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Attach an Instagram Reel or YouTube preparation video."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    item_check = await db.execute(
        select(MenuItem).where(
            MenuItem.id == item_id,
            MenuItem.restaurant_id == tenant.restaurant_id,
        )
    )
    if not item_check.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Menu item not found")

    try:
        platform, embed_id = parse_social_video_url(payload.source_url)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))

    video = MenuItemVideo(
        restaurant_id=tenant.restaurant_id,
        menu_item_id=item_id,
        platform=platform,
        source_url=payload.source_url,
        embed_id=embed_id,
        is_active=True,
    )
    db.add(video)
    await db.commit()
    await db.refresh(video)
    invalidate_menu_cache(str(tenant.restaurant_id))
    return video


@router.delete("/menu-items/{item_id}/videos/{video_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_social_video(
    item_id: uuid.UUID,
    video_id: uuid.UUID,
    tenant: TenantContext = Depends(get_tenant_context),
    db: AsyncSession = Depends(get_db),
):
    """Remove a social preparation video from an item."""
    tenant.require_role([MemberRole.OWNER, MemberRole.MANAGER])

    result = await db.execute(
        select(MenuItemVideo).where(
            MenuItemVideo.id == video_id,
            MenuItemVideo.menu_item_id == item_id,
            MenuItemVideo.restaurant_id == tenant.restaurant_id,
        )
    )
    video = result.scalar_one_or_none()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    await db.delete(video)
    await db.commit()
    invalidate_menu_cache(str(tenant.restaurant_id))
    return None
