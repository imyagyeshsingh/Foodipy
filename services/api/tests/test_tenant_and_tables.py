import uuid
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_tenant_onboarding_and_table_lifecycle(client: AsyncClient):
    uid_a = uuid.uuid4().hex[:6]
    slug_a = f"aura-bistro-{uid_a}"
    user_a = f"user_alice_{uid_a}"

    uid_b = uuid.uuid4().hex[:6]
    slug_b = f"cafe-nova-{uid_b}"
    user_b = f"user_bob_{uid_b}"

    # 1. Verify unprivileged caller cannot onboard a cafe
    unauth_onboard = await client.post(
        "/api/v1/restaurant/onboard",
        json={"name": "Aura Bistro", "slug": slug_a, "currency": "INR"},
        headers={"X-User-ID": user_a},
    )
    assert unauth_onboard.status_code == 403

    # 1b. Onboard Restaurant A with Master Admin Key & Owner Alice
    res_a = await client.post(
        "/api/v1/restaurant/onboard",
        json={"name": "Aura Bistro", "slug": slug_a, "currency": "INR"},
        headers={"X-User-ID": user_a, "X-Master-Admin-Key": "AURADINE_SUPER_ADMIN_2026"},
    )
    assert res_a.status_code == 201
    rest_a_data = res_a.json()
    assert rest_a_data["slug"] == slug_a
    rest_a_id = rest_a_data["id"]

    # 2. Onboard Restaurant B with Master Admin Key & Owner Bob
    res_b = await client.post(
        "/api/v1/restaurant/onboard",
        json={"name": "Cafe Nova", "slug": slug_b, "currency": "INR"},
        headers={"X-User-ID": user_b, "X-Master-Admin-Key": "AURADINE_SUPER_ADMIN_2026"},
    )
    assert res_b.status_code == 201
    rest_b_data = res_b.json()
    rest_b_id = rest_b_data["id"]

    # 3. Create Table 1 in Restaurant A
    table_res = await client.post(
        "/api/v1/restaurant/tables",
        json={"table_number": "Table 1"},
        headers={"X-User-ID": user_a, "X-Restaurant-ID": rest_a_id},
    )
    assert table_res.status_code == 201
    table_data = table_res.json()
    assert table_data["table_number"] == "Table 1"
    assert table_data["is_active"] is True
    qr_token = table_data["qr_token"]
    table_id = table_data["id"]
    assert len(qr_token) >= 16

    # 4. List tables for Restaurant A
    list_a = await client.get(
        "/api/v1/restaurant/tables",
        headers={"X-User-ID": user_a, "X-Restaurant-ID": rest_a_id},
    )
    assert list_a.status_code == 200
    assert len(list_a.json()) >= 1
    assert any(t["id"] == table_id for t in list_a.json())

    # 5. Multi-Tenant Isolation: Restaurant B cannot see Restaurant A's table
    list_b = await client.get(
        "/api/v1/restaurant/tables",
        headers={"X-User-ID": user_b, "X-Restaurant-ID": rest_b_id},
    )
    assert list_b.status_code == 200
    assert all(t["id"] != table_id for t in list_b.json())

    # 6. IDOR Protection: Bob cannot patch Alice's table
    bad_patch = await client.patch(
        f"/api/v1/restaurant/tables/{table_id}",
        json={"table_number": "Hacked Table"},
        headers={"X-User-ID": user_b, "X-Restaurant-ID": rest_b_id},
    )
    assert bad_patch.status_code == 404

    # 7. Public QR Resolution
    pub_res = await client.get(f"/api/v1/public/tables/{qr_token}/context")
    assert pub_res.status_code == 200
    pub_data = pub_res.json()
    assert pub_data["restaurant_slug"] == slug_a
    assert pub_data["restaurant_name"] == "Aura Bistro"
    assert pub_data["table_number"] == "Table 1"
    assert pub_data["currency"] == "INR"

    # 8. Inactivate table and verify public resolution is rejected
    patch_inactive = await client.patch(
        f"/api/v1/restaurant/tables/{table_id}",
        json={"is_active": False},
        headers={"X-User-ID": user_a, "X-Restaurant-ID": rest_a_id},
    )
    assert patch_inactive.status_code == 200
    assert patch_inactive.json()["is_active"] is False

    inactive_check = await client.get(f"/api/v1/public/tables/{qr_token}/context")
    assert inactive_check.status_code == 400

    # 9. Invalidate / Cycle QR Token
    patch_cycle = await client.patch(
        f"/api/v1/restaurant/tables/{table_id}",
        json={"is_active": True, "cycle_qr_token": True},
        headers={"X-User-ID": user_a, "X-Restaurant-ID": rest_a_id},
    )
    assert patch_cycle.status_code == 200
    new_qr_token = patch_cycle.json()["qr_token"]
    assert new_qr_token != qr_token

    # Old token fails
    old_token_check = await client.get(f"/api/v1/public/tables/{qr_token}/context")
    assert old_token_check.status_code == 404

    # New token succeeds
    new_token_check = await client.get(f"/api/v1/public/tables/{new_qr_token}/context")
    assert new_token_check.status_code == 200
    assert new_token_check.json()["table_number"] == "Table 1"
