from typing import Dict, Set
from fastapi import WebSocket
from services.api.app.core.logging import logger


class ConnectionManager:
    """Manages active WebSocket connections grouped by restaurant and public order tokens."""

    def __init__(self):
        # restaurant_id -> set of WebSockets
        self.restaurant_channels: Dict[str, Set[WebSocket]] = {}
        # order_token -> set of WebSockets
        self.order_channels: Dict[str, Set[WebSocket]] = {}

    async def connect_restaurant(self, restaurant_id: str, websocket: WebSocket):
        await websocket.accept()
        if restaurant_id not in self.restaurant_channels:
            self.restaurant_channels[restaurant_id] = set()
        self.restaurant_channels[restaurant_id].add(websocket)
        logger.info(f"WebSocket client connected to restaurant channel: {restaurant_id}")

    def disconnect_restaurant(self, restaurant_id: str, websocket: WebSocket):
        if restaurant_id in self.restaurant_channels:
            self.restaurant_channels[restaurant_id].discard(websocket)
            if not self.restaurant_channels[restaurant_id]:
                del self.restaurant_channels[restaurant_id]
        logger.info(f"WebSocket client disconnected from restaurant channel: {restaurant_id}")

    async def broadcast_to_restaurant(self, restaurant_id: str, message: dict):
        if restaurant_id in self.restaurant_channels:
            dead_connections = set()
            for connection in self.restaurant_channels[restaurant_id]:
                try:
                    await connection.send_json(message)
                except Exception:
                    dead_connections.add(connection)
            for dead in dead_connections:
                self.restaurant_channels[restaurant_id].discard(dead)

    async def connect_order(self, order_token: str, websocket: WebSocket):
        await websocket.accept()
        if order_token not in self.order_channels:
            self.order_channels[order_token] = set()
        self.order_channels[order_token].add(websocket)

    def disconnect_order(self, order_token: str, websocket: WebSocket):
        if order_token in self.order_channels:
            self.order_channels[order_token].discard(websocket)
            if not self.order_channels[order_token]:
                del self.order_channels[order_token]

    async def broadcast_to_order(self, order_token: str, message: dict):
        if order_token in self.order_channels:
            dead_connections = set()
            for connection in self.order_channels[order_token]:
                try:
                    await connection.send_json(message)
                except Exception:
                    dead_connections.add(connection)
            for dead in dead_connections:
                self.order_channels[order_token].discard(dead)


ws_manager = ConnectionManager()
