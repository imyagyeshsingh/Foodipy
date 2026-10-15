from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from services.api.app.db.session import get_db
from services.api.app.models.table import RestaurantTable
from services.api.app.models.tenant import RestaurantStatus
from services.api.app.schemas.table import TablePublicContext

router = APIRouter(prefix="/public", tags=["Public Customer"])


@router.get("/tables/{qr_token}/context", response_model=TablePublicContext)
async def get_table_public_context(
    qr_token: str,
    db: AsyncSession = Depends(get_db),
):
    """
    Public QR resolution endpoint.
    When a customer scans a table QR code, this endpoint resolves the restaurant
    identity, currency, and table context.
    Rejects inactive tables or suspended restaurants.
    """
    query = (
        select(RestaurantTable)
        .options(selectinload(RestaurantTable.restaurant))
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

    return TablePublicContext(
        restaurant_id=restaurant.id,
        restaurant_name=restaurant.name,
        restaurant_slug=restaurant.slug,
        currency=restaurant.currency,
        table_id=table.id,
        table_number=table.table_number,
        qr_token=table.qr_token,
    )
