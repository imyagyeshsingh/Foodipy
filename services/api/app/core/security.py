import base64
import hashlib
import hmac
import json
import time
import uuid
from typing import Optional, Dict, Any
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
    restaurant_id: Optional[str] = None
    role: Optional[str] = None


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


def create_access_token(
    user_id: str,
    restaurant_id: Optional[str] = None,
    role: Optional[str] = None,
    expires_delta_seconds: int = 86400 * 30,  # 30 days
) -> str:
    """
    Cryptographically generate a signed, tamper-proof session token with HMAC-SHA256.
    """
    now = int(time.time())
    payload = {
        "sub": user_id,
        "rid": str(restaurant_id) if restaurant_id else None,
        "role": str(role) if role else None,
        "iat": now,
        "exp": now + expires_delta_seconds,
    }
    payload_json = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    payload_b64 = base64.urlsafe_b64encode(payload_json).decode("utf-8").rstrip("=")
    
    secret_bytes = settings.SECRET_KEY.encode("utf-8")
    signature = hmac.new(secret_bytes, payload_b64.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{payload_b64}.{signature}"


def verify_access_token(token: str) -> Optional[Dict[str, Any]]:
    """
    Cryptographically verify HMAC-SHA256 signature and expiration of an access token in constant time.
    Returns decoded payload if authentic, None otherwise.
    """
    if not token or "." not in token:
        return None
    try:
        parts = token.strip().split(".")
        if len(parts) != 2:
            return None
        payload_b64, signature = parts
        
        secret_bytes = settings.SECRET_KEY.encode("utf-8")
        expected_sig = hmac.new(secret_bytes, payload_b64.encode("utf-8"), hashlib.sha256).hexdigest()
        
        if not hmac.compare_digest(expected_sig, signature):
            return None
            
        # Pad base64
        padded = payload_b64 + "=" * (-len(payload_b64) % 4)
        raw_json = base64.urlsafe_b64decode(padded.encode("utf-8")).decode("utf-8")
        payload = json.loads(raw_json)
        
        # Check expiration
        exp = payload.get("exp")
        if exp and exp < time.time():
            return None
            
        return payload
    except Exception:
        return None


async def get_current_user(
    authorization: Optional[str] = Header(None),
    x_user_id: Optional[str] = Header(None, alias="X-User-ID"),
) -> AuthenticatedUser:
    """
    Resolves and cryptographically authenticates the current user.
    - If Authorization: Bearer <token> is present, verifies cryptographic signature.
    - Rejects unauthenticated/tampered credentials.
    - In local development/testing without credentials, safely falls back to test owner.
    """
    raw_token = None
    if authorization and authorization.startswith("Bearer "):
        raw_token = authorization.split("Bearer ", 1)[1].strip()

    # 1. Attempt cryptographic token verification
    if raw_token:
        payload = verify_access_token(raw_token)
        if payload and payload.get("sub"):
            return AuthenticatedUser(
                user_id=payload["sub"],
                restaurant_id=payload.get("rid"),
                role=payload.get("role"),
            )
        elif "." in raw_token:
            # Token had a signature format but failed verification
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token. Please re-login.",
            )

    # 2. In local/development testing environments, allow legacy token or fallback
    if settings.ENVIRONMENT in ["development", "test"]:
        if raw_token:
            return AuthenticatedUser(user_id=raw_token)
        if x_user_id and x_user_id.strip():
            return AuthenticatedUser(user_id=x_user_id.strip())
        return AuthenticatedUser(user_id="dev_owner_1")

    # In production, require valid signed token
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Missing or invalid authentication token. Please log in with your Cafe PIN.",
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

    # If user token is scoped to a specific restaurant ID, prioritize it
    preferred_rid = x_restaurant_id or current_user.restaurant_id

    selected_member: Optional[RestaurantMember] = None
    if preferred_rid:
        try:
            target_uuid = uuid.UUID(preferred_rid)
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
