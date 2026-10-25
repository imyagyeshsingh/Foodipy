import uuid
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_offline_payment_lifecycle_and_immutable_audit(client: AsyncClient):
    uid = uuid.uuid4().hex[:6]
    slug = f"pay-bistro-{uid}"
    user_owner = f"user_pay_owner_{uid}"

    # 1. Onboard Restaurant
    onboard_res = await client.post(
        "/api/v1/restaurant/onboard",
        json={"name": "Payment Test Bistro", "slug": slug, "currency": "INR"},
        headers={"X-User-ID": user_owner, "X-Master-Admin-Key": "AURADINE_SUPER_ADMIN_2026"},
    )
    assert onboard_res.status_code == 201
    rest_id = onboard_res.json()["id"]

    # 2. Create Table
    tbl_res = await client.post(
        "/api/v1/restaurant/tables",
        json={"table_number": "Table P-1"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert tbl_res.status_code == 201
    qr_token = tbl_res.json()["qr_token"]

    # 3. Create Category & Menu Item
    cat_res = await client.post(
        "/api/v1/restaurant/categories",
        json={"name": "Pasta & Mains", "display_order": 1},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    cat_id = cat_res.json()["id"]

    item_res = await client.post(
        "/api/v1/restaurant/menu-items",
        json={
            "category_id": cat_id,
            "name": "Truffle Tagliolini",
            "price_minor": 100000,  # ₹1000.00
            "currency": "INR",
            "is_available": True,
        },
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert item_res.status_code == 201
    item_id = item_res.json()["id"]

    # 4. Place Public Order (Subtotal: 100000 + 5% tax 5000 = Total: 105000 / ₹1050.00)
    order_res = await client.post(
        "/api/v1/public/orders",
        json={
            "qr_token": qr_token,
            "items": [{"menu_item_id": item_id, "quantity": 1}],
        },
    )
    assert order_res.status_code == 201
    order_data = order_res.json()
    order_id = order_data["id"]
    total_minor = order_data["total_minor"]
    assert total_minor == 105000
    assert order_data["payment_status"] == "UNPAID"
    assert order_data["paid_minor"] == 0
    assert order_data["remaining_balance_minor"] == 105000

    # 5. Separation Check: Advance order to SERVED while remaining UNPAID
    await client.patch(
        f"/api/v1/restaurant/orders/{order_id}/status",
        json={"status": "ACCEPTED"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    await client.patch(
        f"/api/v1/restaurant/orders/{order_id}/status",
        json={"status": "PREPARING"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    await client.patch(
        f"/api/v1/restaurant/orders/{order_id}/status",
        json={"status": "READY"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    served_res = await client.patch(
        f"/api/v1/restaurant/orders/{order_id}/status",
        json={"status": "SERVED"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert served_res.status_code == 200
    assert served_res.json()["status"] == "SERVED"
    assert served_res.json()["payment_status"] == "UNPAID"

    # 6. Record Partial Payment (e.g. ₹500.00 via CASH)
    pay1_res = await client.post(
        f"/api/v1/restaurant/orders/{order_id}/payments",
        json={
            "amount_minor": 50000,
            "method": "CASH",
            "notes": "Partial cash payment from diner",
        },
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert pay1_res.status_code == 201
    pay1_data = pay1_res.json()
    pay1_id = pay1_data["payment"]["id"]
    assert pay1_data["settlement"]["payment_status"] == "PARTIALLY_PAID"
    assert pay1_data["settlement"]["paid_minor"] == 50000
    assert pay1_data["settlement"]["remaining_balance_minor"] == 55000  # 105000 - 50000

    # 7. Balance Validation: Attempt to overpay beyond remaining balance
    overpay_res = await client.post(
        f"/api/v1/restaurant/orders/{order_id}/payments",
        json={
            "amount_minor": 60000,  # ₹600 exceeds remaining ₹550
            "method": "CARD_TERMINAL",
        },
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert overpay_res.status_code == 400
    assert "exceeds remaining balance" in overpay_res.json()["detail"]

    # 8. Record Remaining Balance via UPI_DIRECT (₹550.00) -> Becomes PAID
    pay2_res = await client.post(
        f"/api/v1/restaurant/orders/{order_id}/payments",
        json={
            "amount_minor": 55000,
            "method": "UPI_DIRECT",
            "notes": "Scanned UPI QR on table",
        },
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert pay2_res.status_code == 201
    pay2_data = pay2_res.json()
    assert pay2_data["settlement"]["payment_status"] == "PAID"
    assert pay2_data["settlement"]["paid_minor"] == 105000
    assert pay2_data["settlement"]["remaining_balance_minor"] == 0

    # 9. Verify Settlement and Immutable Audit Trail
    settlement_res = await client.get(
        f"/api/v1/restaurant/orders/{order_id}/settlement",
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert settlement_res.status_code == 200
    settlement = settlement_res.json()
    assert settlement["payment_status"] == "PAID"
    assert len(settlement["payments"]) == 2
    # Both audit events should be RECORDED
    assert len(settlement["audit_events"]) == 2
    for audit in settlement["audit_events"]:
        assert audit["action"] == "RECORDED"
        assert audit["actor_id"] == f"STAFF_{user_owner}"
        assert "payment_status" in audit["after_state"]

    # 10. Void Payment 1 with reason (Void cash payment of ₹500)
    void_res = await client.post(
        f"/api/v1/restaurant/orders/{order_id}/payments/{pay1_id}/void",
        json={"reason": "Customer changed mind and wanted full UPI payment"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert void_res.status_code == 200
    void_data = void_res.json()
    # Now only pay2 (₹550) is active, so remaining is ₹500 and status is PARTIALLY_PAID
    assert void_data["settlement"]["payment_status"] == "PARTIALLY_PAID"
    assert void_data["settlement"]["paid_minor"] == 55000
    assert void_data["settlement"]["remaining_balance_minor"] == 50000

    # 11. Verify Voided Payment Cannot Be Voided Twice
    void_again_res = await client.post(
        f"/api/v1/restaurant/orders/{order_id}/payments/{pay1_id}/void",
        json={"reason": "Trying again"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert void_again_res.status_code == 400
    assert "already been voided" in void_again_res.json()["detail"]

    # 12. Verify Audit Trail Contains VOIDED Action Entry
    settlement_after_void = await client.get(
        f"/api/v1/restaurant/orders/{order_id}/settlement",
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    audit_events = settlement_after_void.json()["audit_events"]
    assert len(audit_events) == 3
    void_event = [a for a in audit_events if a["action"] == "VOIDED"][0]
    assert void_event["reason"] == "Customer changed mind and wanted full UPI payment"
    assert void_event["after_state"]["payment_record_status"] == "VOIDED"
