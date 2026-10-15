import os
import sys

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

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount top-level health checks for host orchestrators (Render / Kubernetes)
app.include_router(health.router)

# Mount API v1 router
app.include_router(api_router, prefix=settings.API_V1_STR)


@app.websocket("/ws/restaurant/{restaurant_id}")
async def websocket_restaurant_endpoint(websocket: WebSocket, restaurant_id: str):
    await ws_manager.connect_restaurant(restaurant_id, websocket)
    try:
        while True:
            # Client heartbeat / ping
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect_restaurant(restaurant_id, websocket)


@app.websocket("/ws/orders/{order_token}")
async def websocket_order_endpoint(websocket: WebSocket, order_token: str):
    await ws_manager.connect_order(order_token, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect_order(order_token, websocket)
