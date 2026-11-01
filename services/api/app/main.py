import os
import sys
import socket

# Resilient DNS fallback for Neon serverless pooler
_orig_getaddrinfo = socket.getaddrinfo

def _neon_dns_fallback(host, port, family=0, type=0, proto=0, flags=0):
    try:
        return _orig_getaddrinfo(host, port, family, type, proto, flags)
    except Exception:
        if host and "neon.tech" in host:
            return _orig_getaddrinfo("18.189.49.143", port, family, type, proto, flags)
        raise

socket.getaddrinfo = _neon_dns_fallback

# Ensure root directory is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../../..")))

from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from services.api.app.api.v1.endpoints import health
from services.api.app.api.v1.router import api_router
from services.api.app.core.config import settings
from services.api.app.core.logging import logger, setup_logging
from services.api.app.core.security import verify_access_token
from services.api.app.db.session import AsyncSessionLocal
from services.api.app.websocket.manager import ws_manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    setup_logging()
    logger.info(f"Starting {settings.APP_NAME} in [{settings.ENVIRONMENT}] mode")
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        logger.info("Database connection successfully established.")
    except Exception as exc:
        logger.warning(f"Database connection warning on startup: {exc}")
    yield
    # Shutdown
    logger.info("Shutting down API server...")


app = FastAPI(
    title=settings.APP_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
    lifespan=lifespan,
)

from typing import Optional
import uuid
from sqlalchemy import select
from services.api.app.models.tenant import RestaurantMember

# CORS Middleware - strictly allows localhost, local Wi-Fi / private subnets, and configured production domains
cors_kwargs = {
    "allow_origins": settings.ALLOWED_ORIGINS,
    "allow_credentials": True,
    "allow_methods": ["*"],
    "allow_headers": ["*"],
}
if settings.ENVIRONMENT == "production":
    cors_kwargs["allow_origin_regex"] = r"https://.*\.vercel\.app|https://.*\.foodipy\.online|https://foodipy\.online"
else:
    cors_kwargs["allow_origin_regex"] = (
        r"https?://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?|https://.*\.vercel\.app|https://.*\.foodipy\.online|https://foodipy\.online"
    )

app.add_middleware(CORSMiddleware, **cors_kwargs)

# Mount top-level health checks for host orchestrators (Render / Kubernetes)
app.include_router(health.router)

# Mount API v1 router
app.include_router(api_router, prefix=settings.API_V1_STR)


@app.websocket("/ws/restaurant/{restaurant_id}")
async def websocket_restaurant_endpoint(
    websocket: WebSocket,
    restaurant_id: str,
    token: Optional[str] = None,
    user_id: Optional[str] = None,
):
    """
    Authenticated WebSocket endpoint for restaurant staff and kitchen screens.
    Enforces active tenant membership and verifies cryptographic tokens before allowing
    connection to sensitive live order stream.
    """
    auth_user = None

    if token:
        payload = verify_access_token(token)
        if payload and payload.get("sub"):
            token_rid = payload.get("rid")
            if token_rid and str(token_rid) != str(restaurant_id):
                await websocket.close(code=1008, reason="Token not valid for this restaurant")
                return
            auth_user = payload["sub"]
        elif settings.ENVIRONMENT in ["development", "test"]:
            # Local dev fallback
            auth_user = token
        else:
            await websocket.close(code=1008, reason="Invalid or expired authentication token")
            return
    elif user_id and settings.ENVIRONMENT in ["development", "test"]:
        auth_user = user_id
    elif settings.ENVIRONMENT == "production":
        await websocket.close(code=1008, reason="Cryptographically signed authentication token required")
        return

    # Verify user belongs to this restaurant
    if auth_user:
        try:
            target_uuid = uuid.UUID(restaurant_id)
            async with AsyncSessionLocal() as session:
                mem_q = select(RestaurantMember).where(
                    RestaurantMember.restaurant_id == target_uuid,
                    RestaurantMember.user_id == auth_user,
                    RestaurantMember.is_active.is_(True),
                )
                res = await session.execute(mem_q)
                member = res.scalar_one_or_none()
                if not member:
                    await websocket.close(
                        code=1008,
                        reason="Access denied: User does not belong to this restaurant",
                    )
                    return
        except ValueError:
            await websocket.close(code=1003, reason="Invalid restaurant UUID")
            return

    await ws_manager.connect_restaurant(restaurant_id, websocket)
    try:
        while True:
            # Client heartbeat / ping
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect_restaurant(restaurant_id, websocket)


@app.websocket("/ws/menu/{restaurant_id}")
async def websocket_menu_endpoint(websocket: WebSocket, restaurant_id: str):
    """
    Public WebSocket endpoint for diner menus.
    Broadcasts public updates (e.g. real-time dish feedback/rating updates).
    Does NOT receive private order tickets or customer PII.
    """
    await ws_manager.connect_menu(restaurant_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect_menu(restaurant_id, websocket)


@app.websocket("/ws/orders/{order_token}")
async def websocket_order_endpoint(websocket: WebSocket, order_token: str):
    """
    Public diner live tracking WebSocket endpoint.
    Scoped strictly to unguessable cryptographic order token.
    """
    await ws_manager.connect_order(order_token, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect_order(order_token, websocket)
