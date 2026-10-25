import uuid
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_cross_tenant_isolation_and_idor_security(client: AsyncClient):
    """
    Multi-tenant security verification:
    Ensures complete isolation between tenants. Users from Tenant A must never be able
    to view, modify, or record payments/feedback on resources belonging to Tenant B.
    """
    uid_a = uuid.uuid4().hex[:6]
    uid_b = uuid.uuid4().hex[:6]

    user_a = f"owner_a_{uid_a}"
    user_b = f"owner_b_{uid_b}"

    # 1. Onboard Tenant A
    onboard_a = await client.post(
        "/api/v1/restaurant/onboard",
        json={"name": "Tenant A Bistro", "slug": f"bistro-a-{uid_a}", "currency": "INR"},
        headers={"X-User-ID": user_a, "X-Master-Admin-Key": "AURADINE_SUPER_ADMIN_2026"},
    )
    assert onboard_a.status_code == 201
    rest_a_id = onboard_a.json()["id"]

    # 2. Onboard Tenant B
    onboard_b = await client.post(
        "/api/v1/restaurant/onboard",
        json={"name": "Tenant B Cafe", "slug": f"cafe-b-{uid_b}", "currency": "INR"},
        headers={"X-User-ID": user_b, "X-Master-Admin-Key": "AURADINE_SUPER_ADMIN_2026"},
    )
    assert onboard_b.status_code == 201
    rest_b_id = onboard_b.json()["id"]

    # 3. Create Tables for Tenant A and Tenant B
    tbl_a_res = await client.post(
        "/api/v1/restaurant/tables",
        json={"table_number": "A-1"},
        headers={"X-User-ID": user_a, "X-Restaurant-ID": rest_a_id},
    )
    assert tbl_a_res.status_code == 201
    tbl_a_id = tbl_a_res.json()["id"]
    qr_token_a = tbl_a_res.json()["qr_token"]

    tbl_b_res = await client.post(
        "/api/v1/restaurant/tables",
        json={"table_number": "B-1"},
        headers={"X-User-ID": user_b, "X-Restaurant-ID": rest_b_id},
    )
    assert tbl_b_res.status_code == 201
    tbl_b_id = tbl_b_res.json()["id"]

    # 4. Create Menu Item for Tenant A
    cat_a = await client.post(
        "/api/v1/restaurant/categories",
        json={"name": "Mains A", "display_order": 1},
        headers={"X-User-ID": user_a, "X-Restaurant-ID": rest_a_id},
    )
    item_a = await client.post(
        "/api/v1/restaurant/menu-items",
        json={
            "category_id": cat_a.json()["id"],
            "name": "Pasta A",
            "price_minor": 50000,
            "currency": "INR",
        },
        headers={"X-User-ID": user_a, "X-Restaurant-ID": rest_a_id},
    )
    item_a_id = item_a.json()["id"]

    # Place Order for Tenant A
    order_a = await client.post(
        "/api/v1/public/orders",
        json={
            "qr_token": qr_token_a,
            "items": [{"menu_item_id": item_a_id, "quantity": 1}],
        },
    )
    assert order_a.status_code == 201
    order_a_id = order_a.json()["id"]

    # --- SECURITY TEST 1: Tenant B attempts to read Tenant A's orders ---
    cross_read_order = await client.get(
        f"/api/v1/restaurant/orders/{order_a_id}",
        headers={"X-User-ID": user_b, "X-Restaurant-ID": rest_b_id},
    )
    # Must fail: Either 404 (Not Found in tenant context) or 403 (Forbidden)
    assert cross_read_order.status_code in (404, 403)

    # --- SECURITY TEST 2: Tenant B attempts to modify Tenant A's order status ---
    cross_modify_status = await client.patch(
        f"/api/v1/restaurant/orders/{order_a_id}/status",
        json={"status": "SERVED"},
        headers={"X-User-ID": user_b, "X-Restaurant-ID": rest_b_id},
    )
    assert cross_modify_status.status_code in (404, 403)

    # --- SECURITY TEST 3: Tenant B attempts to record payment on Tenant A's order ---
    cross_payment = await client.post(
        f"/api/v1/restaurant/orders/{order_a_id}/payments",
        json={"amount_minor": 10000, "method": "CASH"},
        headers={"X-User-ID": user_b, "X-Restaurant-ID": rest_b_id},
    )
    assert cross_payment.status_code in (404, 403)

    # --- SECURITY TEST 4: Tenant B attempts to delete Tenant A's table ---
    cross_del_table = await client.delete(
        f"/api/v1/restaurant/tables/{tbl_a_id}",
        headers={"X-User-ID": user_b, "X-Restaurant-ID": rest_b_id},
    )
    assert cross_del_table.status_code in (404, 403)

    # --- SECURITY TEST 5: Unauthenticated request to staff endpoints is rejected ---
    unauth_req = await client.get("/api/v1/restaurant/orders")
    assert unauth_req.status_code in (401, 403)

    # --- SECURITY TEST 6: Tenant header mismatch (X-User-ID not in X-Restaurant-ID) ---
    fake_tenant_id = str(uuid.uuid4())
    mismatch_req = await client.get(
        "/api/v1/restaurant/orders",
        headers={"X-User-ID": user_a, "X-Restaurant-ID": fake_tenant_id},
    )
    assert mismatch_req.status_code in (401, 403, 404)
