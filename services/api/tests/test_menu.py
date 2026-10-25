import uuid
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_menu_category_and_item_lifecycle(client: AsyncClient):
    uid = uuid.uuid4().hex[:6]
    slug = f"gourmet-lab-{uid}"
    user_chef = f"user_chef_mario_{uid}"

    # 1. Onboard a test restaurant
    res = await client.post(
        "/api/v1/restaurant/onboard",
        json={"name": "Gourmet Lab", "slug": slug, "currency": "INR"},
        headers={"X-User-ID": user_chef, "X-Master-Admin-Key": "AURADINE_SUPER_ADMIN_2026"},
    )
    assert res.status_code == 201
    rest_id = res.json()["id"]

    # 2. Create Category 1: Woodfired Pizza
    cat1_res = await client.post(
        "/api/v1/restaurant/categories",
        json={"name": "Woodfired Pizza", "display_order": 1, "is_active": True},
        headers={"X-User-ID": user_chef, "X-Restaurant-ID": rest_id},
    )
    assert cat1_res.status_code == 201
    cat1_id = cat1_res.json()["id"]

    # 3. Create Category 2: Specialty Beverages
    cat2_res = await client.post(
        "/api/v1/restaurant/categories",
        json={"name": "Specialty Beverages", "display_order": 2, "is_active": True},
        headers={"X-User-ID": user_chef, "X-Restaurant-ID": rest_id},
    )
    assert cat2_res.status_code == 201

    # 4. Create Menu Item with 3D Model and Instagram Reel
    item_payload = {
        "category_id": cat1_id,
        "name": "Truffle Wild Mushroom Pizza",
        "description": "Black truffle cream, wild forest mushrooms, fresh mozzarella, and aromatic thyme.",
        "price_minor": 48000,  # ₹480.00
        "currency": "INR",
        "is_available": True,
        "prep_time_minutes": 20,
        "dietary_flags": ["VEGETARIAN"],
        "initial_photo_url": "https://images.unsplash.com/photo-1513104890138-7c749659a591",
        "initial_3d_model_url": "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Duck/glTF-Binary/Duck.glb",
        "initial_video_url": "https://www.instagram.com/reel/C5xyz123/",
        "variants": [
            {"name": "Regular (10 inch)", "price_delta_minor": 0, "is_default": True},
            {"name": "Large (14 inch)", "price_delta_minor": 15000, "is_default": False},
        ],
        "addons": [
            {"name": "Extra Truffle Oil", "price_minor": 6000, "is_active": True},
        ],
    }
    item_res = await client.post(
        "/api/v1/restaurant/menu-items",
        json=item_payload,
        headers={"X-User-ID": user_chef, "X-Restaurant-ID": rest_id},
    )
    assert item_res.status_code == 201
    item_data = item_res.json()
    assert item_data["name"] == "Truffle Wild Mushroom Pizza"
    assert item_data["price_minor"] == 48000
    assert len(item_data["assets"]) == 2  # image + 3D model
    assert len(item_data["videos"]) == 1
    assert item_data["videos"][0]["platform"] == "INSTAGRAM_REEL"
    assert item_data["videos"][0]["embed_id"] == "C5xyz123"
    assert len(item_data["variants"]) == 2

    # 5. Attach YouTube Shorts video to the item
    item_id = item_data["id"]
    yt_res = await client.post(
        f"/api/v1/restaurant/menu-items/{item_id}/videos",
        json={"source_url": "https://www.youtube.com/shorts/dQw4w9WgXcQ"},
        headers={"X-User-ID": user_chef, "X-Restaurant-ID": rest_id},
    )
    assert yt_res.status_code == 201
    yt_data = yt_res.json()
    assert yt_data["platform"] == "YOUTUBE_SHORTS"
    assert yt_data["embed_id"] == "dQw4w9WgXcQ"

    # 6. Test invalid video URL rejection
    invalid_vid_res = await client.post(
        f"/api/v1/restaurant/menu-items/{item_id}/videos",
        json={"source_url": "https://random-unsupported-site.com/video"},
        headers={"X-User-ID": user_chef, "X-Restaurant-ID": rest_id},
    )
    assert invalid_vid_res.status_code == 400

    # 7. Query Public Menu for Customer
    pub_menu_res = await client.get(f"/api/v1/public/restaurants/{slug}/menu")
    assert pub_menu_res.status_code == 200
    pub_menu = pub_menu_res.json()
    assert pub_menu["restaurant_name"] == "Gourmet Lab"
    assert len(pub_menu["categories"]) == 2

    pizza_cat = next(c for c in pub_menu["categories"] if c["name"] == "Woodfired Pizza")
    assert len(pizza_cat["items"]) == 1
    pizza_item = pizza_cat["items"][0]
    assert pizza_item["name"] == "Truffle Wild Mushroom Pizza"
    assert pizza_item["formatted_price"] == "₹480.00"
    assert pizza_item["model_3d_url"] is not None
    assert pizza_item["video"] is not None
