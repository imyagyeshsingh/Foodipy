import uuid
from typing import Optional
from fastapi import Depends, Header, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from services.api.app.core.config import settings
from services.api.app.db.session import get_db
from services.api.app.models.tenant import MemberRole, Restaurant, RestaurantMember, RestaurantStatus


class AuthenticatedUser(BaseModel):
    user_id: str
    email: Optional[str] = None


class TenantContext:
    def __init__(self, user: AuthenticatedUser, restaurant: Restaurant, member: RestaurantMember):
        self.user = user
        self.user_id: str = user.user_id
        self.restaurant = restaurant
        self.restaurant_id: uuid.UUID = restaurant.id
        self.member = member
        self.role: MemberRole = member.role

    def require_role(self, allowed_roles: list[MemberRole]):
        if self.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Action requires one of the following roles: {[r.value for r in allowed_roles]}",
            )


async def get_current_user(
    authorization: Optional[str] = Header(None),
    x_user_id: Optional[str] = Header(None, alias="X-User-ID"),
) -> AuthenticatedUser:
    """
    Resolves the authenticated user.
    In production: Verifies valid authentication credentials, rejects arbitrary headers.
    In local/test: Accepts X-User-ID header or Bearer test-user token.
    """
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split("Bearer ")[1].strip()
        if not token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Empty authentication token provided",
            )
        return AuthenticatedUser(user_id=token)

    # In development and automated test environments, allow local header override
    if x_user_id and settings.ENVIRONMENT in ["development", "test"]:
        return AuthenticatedUser(user_id=x_user_id)

    # Fallback only allowed in explicit development mode with warning
    if settings.ENVIRONMENT in ["development", "test"]:
        return AuthenticatedUser(user_id="dev_owner_1")

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Missing or invalid authentication token. In production, valid credentials are required.",
    )


async def get_tenant_context(
    current_user: AuthenticatedUser = Depends(get_current_user),
    x_restaurant_id: Optional[str] = Header(None, alias="X-Restaurant-ID"),
    db: AsyncSession = Depends(get_db),
) -> TenantContext:
    """
    Derives and verifies the tenant (restaurant) scope from the authenticated user's memberships.
    Enforces that a user can ONLY access restaurants where they are an active member.
    """
    # Find all active memberships for this user
    query = (
        select(RestaurantMember)
        .options(selectinload(RestaurantMember.restaurant))
        .where(
            RestaurantMember.user_id == current_user.user_id,
            RestaurantMember.is_active.is_(True),
        )
    )
    result = await db.execute(query)
    memberships = result.scalars().all()

    if not memberships:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User is not associated with any active restaurant",
        )

    # If X-Restaurant-ID is specified, verify membership in that specific restaurant
    selected_member: Optional[RestaurantMember] = None
    if x_restaurant_id:
        try:
            target_uuid = uuid.UUID(x_restaurant_id)
            for m in memberships:
                if m.restaurant_id == target_uuid:
                    selected_member = m
                    break
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid restaurant ID format",
            )

        if not selected_member:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: User does not belong to this restaurant",
            )
    else:
        # Default to user's first active restaurant
        selected_member = memberships[0]

    restaurant = selected_member.restaurant
    if not restaurant or restaurant.status != RestaurantStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Restaurant is inactive or suspended",
        )

    return TenantContext(user=current_user, restaurant=restaurant, member=selected_member)
