import uuid
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_order_lifecycle_idempotency_and_snapshots(client: AsyncClient):
    uid = uuid.uuid4().hex[:6]
    slug = f"bistro-order-{uid}"
    user_owner = f"user_bistro_owner_{uid}"

    # 1. Onboard Restaurant
    onboard_res = await client.post(
        "/api/v1/restaurant/onboard",
        json={"name": "Order Test Bistro", "slug": slug, "currency": "INR"},
        headers={"X-User-ID": user_owner, "X-Master-Admin-Key": "AURADINE_SUPER_ADMIN_2026"},
    )
    assert onboard_res.status_code == 201
    rest_id = onboard_res.json()["id"]

    # 2. Create Table
    tbl_res = await client.post(
        "/api/v1/restaurant/tables",
        json={"table_number": "Table T-10"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert tbl_res.status_code == 201
    qr_token = tbl_res.json()["qr_token"]

    # 3. Create Category & Menu Item
    cat_res = await client.post(
        "/api/v1/restaurant/categories",
        json={"name": "Specialty Pizzas", "display_order": 1},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    cat_id = cat_res.json()["id"]

    item_res = await client.post(
        "/api/v1/restaurant/menu-items",
        json={
            "category_id": cat_id,
            "name": "Artisanal Pepperoni Pizza",
            "price_minor": 50000,  # ₹500.00
            "currency": "INR",
            "is_available": True,
            "variants": [
                {"name": "10-inch Medium", "price_delta_minor": 0, "is_default": True},
                {"name": "12-inch Large", "price_delta_minor": 15000, "is_default": False},  # +₹150.00
            ],
            "addons": [
                {"name": "Extra Mozzarella", "price_minor": 5000, "is_active": True},  # +₹50.00
            ],
        },
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert item_res.status_code == 201
    item = item_res.json()
    item_id = item["id"]
    large_variant_id = item["variants"][1]["id"]
    extra_cheese_addon_id = item["addons"][0]["id"]

    # 4. Test Server-Authoritative Price Calculation:
    # 2x Large (+₹150.00 = ₹650.00) with Extra Cheese (+₹50.00 = ₹700.00 each)
    # Subtotal: 2 * 70000 = 140000 (₹1400.00)
    # Tax (5%): 7000 (₹70.00)
    # Total: 147000 (₹1470.00)
    idempotency_key = f"idem-key-{uuid.uuid4().hex}"
    order_payload = {
        "qr_token": qr_token,
        "items": [
            {
                "menu_item_id": item_id,
                "quantity": 2,
                "variant_id": large_variant_id,
                "addon_ids": [extra_cheese_addon_id],
                "special_instructions": "Extra crispy crust please",
            }
        ],
        "special_instructions": "Table by the window",
        "customer_name": "Aarav Sharma",
        "idempotency_key": idempotency_key,
    }

    # First Submission
    order_res1 = await client.post("/api/v1/public/orders", json=order_payload)
    assert order_res1.status_code == 201
    order1 = order_res1.json()

    assert order1["subtotal_minor"] == 140000
    assert order1["tax_minor"] == 7000
    assert order1["total_minor"] == 147000
    assert order1["status"] == "NEW"
    assert order1["table_number"] == "Table T-10"
    assert len(order1["items"]) == 1
    assert order1["items"][0]["item_name_snapshot"] == "Artisanal Pepperoni Pizza"
    assert order1["items"][0]["unit_price_snapshot_minor"] == 70000
    assert order1["items"][0]["line_total_minor"] == 140000

    public_token = order1["public_order_token"]
    order_id = order1["id"]

    # 5. Test Idempotency: Second Submission with SAME key MUST return same order
    order_res2 = await client.post("/api/v1/public/orders", json=order_payload)
    assert order_res2.status_code == 201
    order2 = order_res2.json()
    assert order2["id"] == order1["id"]
    assert order2["order_code"] == order1["order_code"]

    # 6. Test Public Tracking Endpoint
    track_res = await client.get(f"/api/v1/public/orders/{public_token}")
    assert track_res.status_code == 200
    assert track_res.json()["order_code"] == order1["order_code"]
    assert track_res.json()["status"] == "NEW"

    # 7. Test Staff Order Status Progression (NEW -> ACCEPTED -> PREPARING)
    # First: NEW -> ACCEPTED
    accept_res = await client.patch(
        f"/api/v1/restaurant/orders/{order_id}/status",
        json={"status": "ACCEPTED", "reason": "Ticket acknowledged"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert accept_res.status_code == 200
    assert accept_res.json()["status"] == "ACCEPTED"

    # Second: ACCEPTED -> PREPARING
    prep_res = await client.patch(
        f"/api/v1/restaurant/orders/{order_id}/status",
        json={"status": "PREPARING", "reason": "Chef started cooking"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert prep_res.status_code == 200
    updated_order = prep_res.json()
    assert updated_order["status"] == "PREPARING"
    assert len(updated_order["status_history"]) == 3
    assert updated_order["status_history"][2]["new_status"] == "PREPARING"

    # Test State Machine Guard: Illegal jump PREPARING -> NEW should be rejected with 400
    illegal_res = await client.patch(
        f"/api/v1/restaurant/orders/{order_id}/status",
        json={"status": "NEW"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert illegal_res.status_code == 400
    assert "illegal transition" in illegal_res.json()["detail"].lower()

    # 8. Test Sold-Out Item Rejection:
    # Toggle item availability to false, verify order is rejected
    await client.patch(
        f"/api/v1/restaurant/menu-items/{item_id}",
        json={"is_available": False},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    failed_order_res = await client.post(
        "/api/v1/public/orders",
        json={
            "qr_token": qr_token,
            "items": [{"menu_item_id": item_id, "quantity": 1}],
            "idempotency_key": f"new-key-{uuid.uuid4().hex}",
        },
    )
    assert failed_order_res.status_code == 400
    assert "sold out" in failed_order_res.json()["detail"].lower()
