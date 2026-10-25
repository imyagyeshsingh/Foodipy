"""Seed script to populate rich culinary categories, items, 3D GLB models, and Instagram/YouTube videos for Aura Luxury Cafe & Bistro."""

import asyncio
import sys
import uuid
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from services.api.app.db.session import AsyncSessionLocal
from services.api.app.models.tenant import Restaurant
from services.api.app.models.menu import (
    MenuCategory,
    MenuItem,
    MenuItemAsset,
    MenuItemVideo,
    MenuItemVariant,
    MenuItemAddon,
    AssetType,
    VideoPlatform,
)
from services.api.app.core.video_parser import parse_social_video_url


async def seed_menu():
    async with AsyncSessionLocal() as session:
        # 1. Fetch demo restaurant
        result = await session.execute(
            select(Restaurant).where(Restaurant.slug == "aura-luxury-cafe")
        )
        restaurant = result.scalar_one_or_none()
        if not restaurant:
            # Fallback to first restaurant
            res2 = await session.execute(select(Restaurant).limit(1))
            restaurant = res2.scalar_one_or_none()

        if not restaurant:
            print("❌ No restaurant found to seed menu for! Run onboarding first.")
            return

        print(f"🍽️ Seeding menu for '{restaurant.name}' ({restaurant.id})...")

        # Check if categories already exist
        cat_check = await session.execute(
            select(MenuCategory).where(MenuCategory.restaurant_id == restaurant.id)
        )
        existing_cats = cat_check.scalars().all()
        if existing_cats:
            print(f"ℹ️ Found {len(existing_cats)} existing categories. Clearing old menu items for clean seed...")
            for c in existing_cats:
                await session.delete(c)
            await session.commit()

        # Define Categories and Dishes
        menu_structure = [
            {
                "category_name": "Artisanal Starters & Appetizers",
                "display_order": 1,
                "items": [
                    {
                        "name": "Truffle Burrata & Heirloom Bruschetta",
                        "description": "Creamy pugliese burrata drizzled with white truffle oil, slow-roasted San Marzano tomatoes, and aged balsamic glaze on artisanal sourdough.",
                        "price_minor": 42000,
                        "prep_time": 12,
                        "dietary": ["Vegetarian", "Chef's Special"],
                        "photo_url": "https://images.unsplash.com/photo-1592417817098-8f3d6910985b?auto=format&fit=crop&w=800&q=80",
                        "model_3d_url": "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Avocado/glTF-Binary/Avocado.glb",
                        "video_url": "https://www.instagram.com/reel/C3_7Z3gS1oW/",
                        "variants": [
                            {"name": "Standard Portion", "price_delta_minor": 0, "is_default": True},
                            {"name": "Double Burrata Truffle", "price_delta_minor": 15000, "is_default": False},
                        ],
                        "addons": [
                            {"name": "Garlic Sourdough Crisp", "price_minor": 6000},
                            {"name": "Toasted Pine Nuts", "price_minor": 4500},
                        ],
                    },
                    {
                        "name": "Crispy Calamari & Herb Aioli",
                        "description": "Tender squid rings lightly dusted with semolina, fried crisp with lemon-pepper seasoning and house wild herb emulsion.",
                        "price_minor": 38000,
                        "prep_time": 10,
                        "dietary": ["Non-Veg", "Crispy"],
                        "photo_url": "https://images.unsplash.com/photo-1604909052743-94e838986d24?auto=format&fit=crop&w=800&q=80",
                        "model_3d_url": None,
                        "video_url": "https://www.youtube.com/shorts/dQw4w9WgXcQ",
                        "variants": [],
                        "addons": [{"name": "Extra Tartar Dip", "price_minor": 3000}],
                    },
                ],
            },
            {
                "category_name": "Wood-Fired Neapolitan Pizzas",
                "display_order": 2,
                "items": [
                    {
                        "name": "Smoked Scamorza & Wild Mushroom Pizza",
                        "description": "Hand-stretched 48-hour fermented sourdough crust, San Marzano D.O.P. tomato coulis, wild forest mushrooms, smoked scamorza, and fresh rosemary.",
                        "price_minor": 68000,
                        "prep_time": 18,
                        "dietary": ["Vegetarian", "Wood-Fired"],
                        "photo_url": "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80",
                        "model_3d_url": "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Duck/glTF-Binary/Duck.glb",
                        "video_url": "https://www.instagram.com/reel/C3_7Z3gS1oW/",
                        "variants": [
                            {"name": "10-inch Personal", "price_delta_minor": 0, "is_default": True},
                            {"name": "12-inch Sharing", "price_delta_minor": 18000, "is_default": False},
                        ],
                        "addons": [
                            {"name": "Extra Smoked Cheese", "price_minor": 9000},
                            {"name": "Hot Chili Infused Honey", "price_minor": 4000},
                        ],
                    },
                    {
                        "name": "Artisanal Margherita di Bufala",
                        "description": "San Marzano sauce, fresh buffalo mozzarella, hand-picked sweet basil, and extra virgin cold-pressed olive oil.",
                        "price_minor": 58000,
                        "prep_time": 15,
                        "dietary": ["Vegetarian", "Classic"],
                        "photo_url": "https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=800&q=80",
                        "model_3d_url": "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Avocado/glTF-Binary/Avocado.glb",
                        "video_url": None,
                        "variants": [],
                        "addons": [{"name": "Add Truffle Oil", "price_minor": 8000}],
                    },
                ],
            },
            {
                "category_name": "Handcrafted Pastas & Mains",
                "display_order": 3,
                "items": [
                    {
                        "name": "Pan-Seared Herb Gnocchi alla Sorrentina",
                        "description": "House-made potato pillows pan-crisped with butter sage, melted buffalo mozzarella, and sweet basil passata.",
                        "price_minor": 54000,
                        "prep_time": 15,
                        "dietary": ["Vegetarian", "Handcrafted"],
                        "photo_url": "https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=800&q=80",
                        "model_3d_url": None,
                        "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                        "variants": [
                            {"name": "Single Portion", "price_delta_minor": 0, "is_default": True},
                        ],
                        "addons": [{"name": "Fresh Shaved Parmigiano", "price_minor": 6000}],
                    },
                ],
            },
            {
                "category_name": "Artisan Beverages & Mocktails",
                "display_order": 4,
                "items": [
                    {
                        "name": "Smoked Hibiscus & Rosemary Sparkler",
                        "description": "Cold-infused organic hibiscus nectar, fresh cold-pressed ruby grapefruit, smoked rosemary sprig, and sparkling mineral water.",
                        "price_minor": 29000,
                        "prep_time": 6,
                        "dietary": ["Vegan", "Gluten-Free", "Cold-Pressed"],
                        "photo_url": "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80",
                        "model_3d_url": "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/WaterBottle/glTF-Binary/WaterBottle.glb",
                        "video_url": "https://www.youtube.com/shorts/dQw4w9WgXcQ",
                        "variants": [],
                        "addons": [{"name": "Chia Seed Infusion", "price_minor": 2500}],
                    },
                ],
            },
        ]

        total_items = 0
        for cat_data in menu_structure:
            category = MenuCategory(
                restaurant_id=restaurant.id,
                name=cat_data["category_name"],
                display_order=cat_data["display_order"],
                is_active=True,
            )
            session.add(category)
            await session.flush()

            for item_data in cat_data["items"]:
                item = MenuItem(
                    restaurant_id=restaurant.id,
                    category_id=category.id,
                    name=item_data["name"],
                    description=item_data["description"],
                    price_minor=item_data["price_minor"],
                    currency=restaurant.currency or "INR",
                    is_available=True,
                    prep_time_minutes=item_data["prep_time"],
                    dietary_flags=item_data["dietary"],
                )
                session.add(item)
                await session.flush()
                total_items += 1

                # Photo Asset
                if item_data.get("photo_url"):
                    session.add(
                        MenuItemAsset(
                            restaurant_id=restaurant.id,
                            menu_item_id=item.id,
                            asset_type=AssetType.IMAGE,
                            provider_url=item_data["photo_url"],
                        )
                    )

                # 3D Model Asset
                if item_data.get("model_3d_url"):
                    session.add(
                        MenuItemAsset(
                            restaurant_id=restaurant.id,
                            menu_item_id=item.id,
                            asset_type=AssetType.MODEL_3D,
                            provider_url=item_data["model_3d_url"],
                        )
                    )

                # Social Video
                if item_data.get("video_url"):
                    platform, embed_id = parse_social_video_url(item_data["video_url"])
                    session.add(
                        MenuItemVideo(
                            restaurant_id=restaurant.id,
                            menu_item_id=item.id,
                            platform=platform,
                            source_url=item_data["video_url"],
                            embed_id=embed_id,
                            is_active=True,
                        )
                    )

                # Variants
                for v in item_data.get("variants", []):
                    session.add(
                        MenuItemVariant(
                            menu_item_id=item.id,
                            name=v["name"],
                            price_delta_minor=v["price_delta_minor"],
                            is_default=v["is_default"],
                        )
                    )

                # Addons
                for a in item_data.get("addons", []):
                    session.add(
                        MenuItemAddon(
                            menu_item_id=item.id,
                            name=a["name"],
                            price_minor=a["price_minor"],
                            is_active=True,
                        )
                    )

        await session.commit()
        print(f"✅ Successfully seeded {len(menu_structure)} categories and {total_items} dishes with 3D models and videos!")


if __name__ == "__main__":
    asyncio.run(seed_menu())
