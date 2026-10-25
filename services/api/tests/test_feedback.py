import uuid
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_feedback_ratings_reactions_and_moderation(client: AsyncClient):
    uid = uuid.uuid4().hex[:6]
    slug = f"feedback-cafe-{uid}"
    user_owner = f"user_fb_owner_{uid}"

    # 1. Onboard Restaurant
    onboard_res = await client.post(
        "/api/v1/restaurant/onboard",
        json={"name": "Feedback Test Cafe", "slug": slug, "currency": "INR"},
        headers={"X-User-ID": user_owner, "X-Master-Admin-Key": "AURADINE_SUPER_ADMIN_2026"},
    )
    assert onboard_res.status_code == 201
    rest_id = onboard_res.json()["id"]

    # 2. Create Table
    tbl_res = await client.post(
        "/api/v1/restaurant/tables",
        json={"table_number": "Table FB-1"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert tbl_res.status_code == 201
    qr_token = tbl_res.json()["qr_token"]

    # 3. Create Category & Menu Item
    cat_res = await client.post(
        "/api/v1/restaurant/categories",
        json={"name": "Signature Mains", "display_order": 1},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    cat_id = cat_res.json()["id"]

    item_res = await client.post(
        "/api/v1/restaurant/menu-items",
        json={
            "category_id": cat_id,
            "name": "Artisanal Burrata Pizza",
            "price_minor": 85000,
            "currency": "INR",
            "is_available": True,
        },
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert item_res.status_code == 201
    item_id = item_res.json()["id"]

    # 4. Place Public Order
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
    order_token = order_data["public_order_token"]
    order_item_id = order_data["items"][0]["id"]

    # 5. Verify Unserved Order Rejects Feedback (Eligibility Check)
    unserved_review = await client.post(
        f"/api/v1/public/orders/{order_token}/items/{order_item_id}/review",
        json={"rating": 5, "review_text": "Premature review"},
    )
    assert unserved_review.status_code == 400
    assert "after dishes have been served" in unserved_review.json()["detail"]

    unserved_reaction = await client.post(
        f"/api/v1/public/orders/{order_token}/items/{order_item_id}/reaction",
        json={"reaction": "LOVE"},
    )
    assert unserved_reaction.status_code == 400
    assert "after dishes have been served" in unserved_reaction.json()["detail"]

    # Check feedback status shows not eligible
    status_res = await client.get(f"/api/v1/public/orders/{order_token}/feedback")
    assert status_res.status_code == 200
    assert status_res.json()["is_eligible"] is False

    # 6. Advance Order to SERVED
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

    # Feedback status now eligible!
    status_res = await client.get(f"/api/v1/public/orders/{order_token}/feedback")
    assert status_res.status_code == 200
    assert status_res.json()["is_eligible"] is True

    # 7. Submit 5-Star Review with Text
    review_res = await client.post(
        f"/api/v1/public/orders/{order_token}/items/{order_item_id}/review",
        json={"rating": 5, "review_text": "Exceptional crust and freshest cheese!"},
    )
    assert review_res.status_code == 200
    rev_json = review_res.json()
    review_id = rev_json["review"]["id"]
    assert rev_json["review"]["rating"] == 5
    assert rev_json["aggregate"]["average_rating"] == 5.0
    assert rev_json["aggregate"]["review_count"] == 1
    assert rev_json["aggregate"]["rating_breakdown"]["5"] == 1

    # 8. Update Review to 4-Star (Verifies Uniqueness & No Duplicate Inflation)
    update_rev_res = await client.post(
        f"/api/v1/public/orders/{order_token}/items/{order_item_id}/review",
        json={"rating": 4, "review_text": "Great pizza, but slightly charred crust edge"},
    )
    assert update_rev_res.status_code == 200
    upd_json = update_rev_res.json()
    assert upd_json["review"]["id"] == review_id  # Same record updated
    assert upd_json["review"]["rating"] == 4
    assert upd_json["aggregate"]["average_rating"] == 4.0
    assert upd_json["aggregate"]["review_count"] == 1  # Did NOT increment review_count to 2
    assert upd_json["aggregate"]["rating_breakdown"]["4"] == 1
    assert upd_json["aggregate"]["rating_breakdown"]["5"] == 0

    # 9. Submit Reaction "LOVE"
    rx_res = await client.post(
        f"/api/v1/public/orders/{order_token}/items/{order_item_id}/reaction",
        json={"reaction": "LOVE"},
    )
    assert rx_res.status_code == 200
    rx_json = rx_res.json()
    assert rx_json["reaction"]["reaction"] == "LOVE"
    assert rx_json["aggregate"]["reaction_counts"]["LOVE"] == 1

    # 10. Switch Reaction to "TASTY" (Verifies Replacement Without Vote Inflation)
    switch_rx_res = await client.post(
        f"/api/v1/public/orders/{order_token}/items/{order_item_id}/reaction",
        json={"reaction": "TASTY"},
    )
    assert switch_rx_res.status_code == 200
    switch_json = switch_rx_res.json()
    assert switch_json["reaction"]["reaction"] == "TASTY"
    assert switch_json["aggregate"]["reaction_counts"]["LOVE"] == 0  # Replaced
    assert switch_json["aggregate"]["reaction_counts"]["TASTY"] == 1  # 1 total

    # 11. Check Public Menu Item Aggregate Endpoint
    public_agg_res = await client.get(f"/api/v1/public/menu-items/{item_id}/feedback")
    assert public_agg_res.status_code == 200
    pub_agg = public_agg_res.json()
    assert pub_agg["average_rating"] == 4.0
    assert pub_agg["review_count"] == 1
    assert len(pub_agg["recent_reviews"]) == 1
    assert pub_agg["recent_reviews"][0]["review_text"] == "Great pizza, but slightly charred crust edge"

    # 12. Owner Moderation: Flag Inappropriate Text
    flag_res = await client.patch(
        f"/api/v1/restaurant/reviews/{review_id}/flag",
        json={"is_flagged": True, "reason": "Reported inappropriate language"},
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert flag_res.status_code == 200
    assert flag_res.json()["is_flagged"] is True

    # Mathematical average remains intact, but flagged review text is hidden from recent_reviews
    public_agg_after_flag = await client.get(f"/api/v1/public/menu-items/{item_id}/feedback")
    assert public_agg_after_flag.status_code == 200
    flagged_pub_agg = public_agg_after_flag.json()
    assert flagged_pub_agg["average_rating"] == 4.0  # Mathematical rating preserved!
    assert flagged_pub_agg["review_count"] == 1
    assert len(flagged_pub_agg["recent_reviews"]) == 0  # Flagged text hidden from public!

    # 13. Owner Management Review Listing
    reviews_list_res = await client.get(
        "/api/v1/restaurant/reviews",
        headers={"X-User-ID": user_owner, "X-Restaurant-ID": rest_id},
    )
    assert reviews_list_res.status_code == 200
    revs = reviews_list_res.json()
    assert len(revs) == 1
    assert revs[0]["id"] == review_id
    assert revs[0]["is_flagged"] is True
