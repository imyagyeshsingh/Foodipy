import uuid
import pytest
from httpx import AsyncClient
from services.api.app.main import app
from services.api.app.websocket.manager import ws_manager


@pytest.mark.asyncio
async def test_websocket_channel_and_broadcast_lifecycle(client: AsyncClient):
    uid = uuid.uuid4().hex[:6]
    slug = f"ws-bistro-{uid}"
    user_owner = f"user_ws_{uid}"

    # 1. Onboard restaurant
    onboard_res = await client.post(
        "/api/v1/restaurant/onboard",
        json={"name": "WS Live Bistro", "slug": slug, "currency": "INR"},
        headers={"X-User-ID": user_owner, "X-Master-Admin-Key": "AURADINE_SUPER_ADMIN_2026"},
    )
    assert onboard_res.status_code == 201
    rest_id = onboard_res.json()["id"]

    # 2. Test ConnectionManager channel mechanics directly
    class MockWebSocket:
        def __init__(self):
            self.accepted = False
            self.sent_messages = []

        async def accept(self):
            self.accepted = True

        async def send_json(self, data):
            self.sent_messages.append(data)

    mock_ws_rest = MockWebSocket()
    mock_ws_order = MockWebSocket()

    order_token = f"token_{uid}"

    # Connect restaurant screen
    await ws_manager.connect_restaurant(rest_id, mock_ws_rest)
    assert mock_ws_rest.accepted is True
    assert mock_ws_rest.sent_messages[0]["event"] == "CONNECTED"

    # Connect diner phone screen
    await ws_manager.connect_order(order_token, mock_ws_order)
    assert mock_ws_order.accepted is True
    assert mock_ws_order.sent_messages[0]["event"] == "CONNECTED"

    # Broadcast ORDER_CREATED to restaurant
    sample_order_data = {"order_code": "ORD-099", "status": "NEW"}
    await ws_manager.broadcast_to_restaurant(rest_id, "ORDER_CREATED", sample_order_data)
    assert len(mock_ws_rest.sent_messages) == 2
    assert mock_ws_rest.sent_messages[1]["event"] == "ORDER_CREATED"
    assert mock_ws_rest.sent_messages[1]["data"]["order_code"] == "ORD-099"

    # Broadcast ORDER_STATUS_UPDATED to both
    status_update = {"order_code": "ORD-099", "status": "PREPARING"}
    await ws_manager.broadcast_to_restaurant(rest_id, "ORDER_STATUS_UPDATED", status_update)
    await ws_manager.broadcast_to_order(order_token, "ORDER_STATUS_UPDATED", status_update)

    assert mock_ws_rest.sent_messages[2]["event"] == "ORDER_STATUS_UPDATED"
    assert mock_ws_rest.sent_messages[2]["data"]["status"] == "PREPARING"

    assert len(mock_ws_order.sent_messages) == 2
    assert mock_ws_order.sent_messages[1]["event"] == "ORDER_STATUS_UPDATED"
    assert mock_ws_order.sent_messages[1]["data"]["status"] == "PREPARING"

    # Clean disconnect
    ws_manager.disconnect_restaurant(rest_id, mock_ws_rest)
    ws_manager.disconnect_order(order_token, mock_ws_order)
