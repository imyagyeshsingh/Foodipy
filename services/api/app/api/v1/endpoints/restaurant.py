import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from services.api.app.core.security import (
    AuthenticatedUser,
    TenantContext,
    get_current_user,
    get_tenant_context,
)
from services.api.app.db.session import get_db
from services.api.app.models.table import RestaurantTable, generate_qr_token
from services.api.app.models.tenant import MemberRole, Restaurant, RestaurantMember, RestaurantStatus
from services.api.app.schemas.table import TableCreate, TableResponse, TableUpdate
from services.api.app.schemas.tenant import RestaurantCreate, RestaurantMeResponse, RestaurantResponse

router = APIRouter(prefix="/restaurant", tags=["Restaurant Management"])


@router.post("/onboard", response_model=RestaurantResponse, status_code=status.HTTP_201_CREATED)
async def onboard_restaurant(
    payload: RestaurantCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Initial onboarding: Create a restaurant and set the current user as OWNER."""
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
