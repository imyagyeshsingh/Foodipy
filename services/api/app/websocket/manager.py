import asyncio
import json
import uuid
from datetime import datetime, timezone
from typing import Dict, Set, Any
from fastapi import WebSocket
from services.api.app.core.logging import logger


def json_serializer(obj):
    if isinstance(obj, datetime):
        return obj.isoformat()
    if isinstance(obj, uuid.UUID):
        return str(obj)
    if hasattr(obj, "model_dump"):
        return obj.model_dump(mode="json")
    if hasattr(obj, "dict"):
        return obj.dict()
    if hasattr(obj, "value"):
        return obj.value
    raise TypeError(f"Type {type(obj)} not serializable")


class ConnectionManager:
    """Manages active WebSocket connections grouped by restaurant and public order tokens."""

    def __init__(self):
        # restaurant_id (str) -> set of WebSockets for STAFF / KITCHEN orders
        self.restaurant_channels: Dict[str, Set[WebSocket]] = {}
        # restaurant_id (str) -> set of WebSockets for PUBLIC diner menu updates
        self.menu_channels: Dict[str, Set[WebSocket]] = {}
        # order_token (str) -> set of WebSockets
        self.order_channels: Dict[str, Set[WebSocket]] = {}

    async def connect_restaurant(self, restaurant_id: str, websocket: WebSocket):
        await websocket.accept()
        if restaurant_id not in self.restaurant_channels:
            self.restaurant_channels[restaurant_id] = set()
        self.restaurant_channels[restaurant_id].add(websocket)
        logger.info(f"WebSocket client connected to restaurant channel: {restaurant_id}")
        # Send initial connection acknowledgment
        await websocket.send_json({
            "event": "CONNECTED",
            "channel": f"restaurant_{restaurant_id}",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })

    def disconnect_restaurant(self, restaurant_id: str, websocket: WebSocket):
        if restaurant_id in self.restaurant_channels:
            self.restaurant_channels[restaurant_id].discard(websocket)
            if not self.restaurant_channels[restaurant_id]:
                del self.restaurant_channels[restaurant_id]
        logger.info(f"WebSocket client disconnected from restaurant channel: {restaurant_id}")

    async def connect_menu(self, restaurant_id: str, websocket: WebSocket):
        await websocket.accept()
        if restaurant_id not in self.menu_channels:
            self.menu_channels[restaurant_id] = set()
        self.menu_channels[restaurant_id].add(websocket)
        logger.info(f"WebSocket client connected to public menu channel: {restaurant_id}")
        await websocket.send_json({
            "event": "CONNECTED",
            "channel": f"menu_{restaurant_id}",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })

    def disconnect_menu(self, restaurant_id: str, websocket: WebSocket):
        if restaurant_id in self.menu_channels:
            self.menu_channels[restaurant_id].discard(websocket)
            if not self.menu_channels[restaurant_id]:
                del self.menu_channels[restaurant_id]
        logger.info(f"WebSocket client disconnected from public menu channel: {restaurant_id}")

    async def broadcast_to_menu(self, restaurant_id: str, event_type: str, data: Any):
        """Send menu-level public update (e.g. dish feedback ratings) to diner devices."""
        if restaurant_id in self.menu_channels:
            message = {
                "event": event_type,
                "data": data,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
            serialized = json.loads(json.dumps(message, default=json_serializer))
            dead_connections = set()
            for connection in list(self.menu_channels[restaurant_id]):
                try:
                    await asyncio.wait_for(connection.send_json(serialized), timeout=2.0)
                except Exception as err:
                    logger.debug(f"Failed to send to menu connection, dropping: {err}")
                    dead_connections.add(connection)
            for dead in dead_connections:
                self.menu_channels[restaurant_id].discard(dead)

    async def broadcast_to_restaurant(self, restaurant_id: str, event_type: str, data: Any):
        """Send structured event payload to all screens subscribed to this restaurant."""
        if restaurant_id in self.restaurant_channels:
            message = {
                "event": event_type,
                "data": data,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
            # Prepare serialized message
            serialized = json.loads(json.dumps(message, default=json_serializer))
            dead_connections = set()
            for connection in list(self.restaurant_channels[restaurant_id]):
                try:
                    await asyncio.wait_for(connection.send_json(serialized), timeout=2.0)
                except Exception as err:
                    logger.debug(f"Failed to send to restaurant connection, dropping: {err}")
                    dead_connections.add(connection)
            for dead in dead_connections:
                self.restaurant_channels[restaurant_id].discard(dead)

    async def connect_order(self, order_token: str, websocket: WebSocket):
        await websocket.accept()
        if order_token not in self.order_channels:
            self.order_channels[order_token] = set()
        self.order_channels[order_token].add(websocket)
        logger.info(f"WebSocket client connected to order channel: {order_token}")
        await websocket.send_json({
            "event": "CONNECTED",
            "channel": f"order_{order_token}",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })

    def disconnect_order(self, order_token: str, websocket: WebSocket):
        if order_token in self.order_channels:
            self.order_channels[order_token].discard(websocket)
            if not self.order_channels[order_token]:
                del self.order_channels[order_token]
        logger.info(f"WebSocket client disconnected from order channel: {order_token}")

    async def broadcast_to_order(self, order_token: str, event_type: str, data: Any):
        """Send live update to customer tracking screen."""
        if order_token in self.order_channels:
            message = {
                "event": event_type,
                "data": data,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
            serialized = json.loads(json.dumps(message, default=json_serializer))
            dead_connections = set()
            for connection in list(self.order_channels[order_token]):
                try:
                    await asyncio.wait_for(connection.send_json(serialized), timeout=2.0)
                except Exception as err:
                    logger.debug(f"Failed to send to order connection, dropping: {err}")
                    dead_connections.add(connection)
            for dead in dead_connections:
                self.order_channels[order_token].discard(dead)


ws_manager = ConnectionManager()
