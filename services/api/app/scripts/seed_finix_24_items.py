"""
Seed script to add exactly 24 items across 8 categories (3 items per category)
SPECIFICALLY AND ONLY for Finix Cafe (slug: 'finix').
Does not modify or touch any other restaurant.
"""

import asyncio
import sys
from pathlib import Path

# Add project root to sys.path
current_file = Path(__file__).resolve()
# Restaurant Project is 5 levels up: app/scripts/file -> app -> api -> services -> Restaurant Project
root_dir = current_file.parents[4]
sys.path.insert(0, str(root_dir))

from sqlalchemy import select
from services.api.app.db.session import AsyncSessionLocal
from services.api.app.models.tenant import Restaurant
from services.api.app.models.menu import (
    MenuCategory,
    MenuItem,
    MenuItemAsset,
    MenuItemVariant,
    MenuItemAddon,
    AssetType,
)

FINIX_MENU = [
    {
        "category_name": "Special Beverages & Cold Brews",
        "display_order": 1,
        "items": [
            {
                "name": "Finix Signature Cold Coffee",
                "description": "Our iconic slow-steeped espresso blend shaken with rich vanilla dairy cream and crushed ice.",
                "price_minor": 18000,
                "prep_time": 6,
                "dietary": ["Vegetarian", "Bestseller"],
                "photo_url": "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Regular (350ml)", "price_delta_minor": 0, "is_default": True},
                    {"name": "Large with Extra Shot (500ml)", "price_delta_minor": 4000, "is_default": False},
                ],
                "addons": [
                    {"name": "Hazelnut Syrup", "price_minor": 3000},
                    {"name": "Whipped Cream", "price_minor": 2500},
                ],
            },
            {
                "name": "Mango Alphonso Thick Shake",
                "description": "Sun-ripened Ratnagiri Alphonso mango pulp blended with rich dairy cream and vanilla bean gelato.",
                "price_minor": 19900,
                "prep_time": 8,
                "dietary": ["Vegetarian", "Popular"],
                "photo_url": "https://images.unsplash.com/photo-1546173159-315724a31696?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Standard (400ml)", "price_delta_minor": 0, "is_default": True},
                    {"name": "Jumbo Tub (600ml)", "price_delta_minor": 5000, "is_default": False},
                ],
                "addons": [
                    {"name": "Chia Seeds", "price_minor": 2000},
                    {"name": "Chopped Pistachios", "price_minor": 3000},
                ],
            },
            {
                "name": "Iced Spanish Latte & Caramel",
                "description": "Double shot espresso layered with condensed milk, chilled oat milk, and golden caramel drizzle.",
                "price_minor": 21000,
                "prep_time": 7,
                "dietary": ["Vegetarian"],
                "photo_url": "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Dairy Milk", "price_delta_minor": 0, "is_default": True},
                    {"name": "Oat Milk Alternative", "price_delta_minor": 3000, "is_default": False},
                ],
                "addons": [
                    {"name": "Extra Caramel Drizzle", "price_minor": 2500},
                ],
            },
        ],
    },
    {
        "category_name": "Gourmet Burgers & Sliders",
        "display_order": 2,
        "items": [
            {
                "name": "Finix Crispy Paneer Burger",
                "description": "Crunchy spiced paneer patty topped with chipotle mayo, fresh iceberg lettuce, and melted cheese in a toasted brioche bun.",
                "price_minor": 24000,
                "prep_time": 12,
                "dietary": ["Vegetarian", "Chef's Special"],
                "photo_url": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Single Patty", "price_delta_minor": 0, "is_default": True},
                    {"name": "Double Patty Supreme", "price_delta_minor": 8000, "is_default": False},
                ],
                "addons": [
                    {"name": "Melted Cheese Slice", "price_minor": 3000},
                    {"name": "Jalapeno Relish", "price_minor": 2500},
                ],
            },
            {
                "name": "Smoked BBQ Chicken Burger",
                "description": "Grilled tender chicken breast glazed in hickory BBQ sauce with caramelized onions and aged cheddar cheese.",
                "price_minor": 28000,
                "prep_time": 14,
                "dietary": ["Non-Veg", "Bestseller"],
                "photo_url": "https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Regular Stack", "price_delta_minor": 0, "is_default": True},
                    {"name": "Monster Double Stack", "price_delta_minor": 10000, "is_default": False},
                ],
                "addons": [
                    {"name": "Crispy Chicken Bacon", "price_minor": 4500},
                    {"name": "Truffle Mayo Dip", "price_minor": 3500},
                ],
            },
            {
                "name": "Truffle Mushroom Swiss Burger",
                "description": "Sautéed button & portobello mushrooms, melted Swiss cheese, crispy onion straws, and herb garlic aioli.",
                "price_minor": 26000,
                "prep_time": 12,
                "dietary": ["Vegetarian"],
                "photo_url": "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Buttered Brioche Bun", "price_delta_minor": 0, "is_default": True},
                    {"name": "Multigrain Bun", "price_delta_minor": 2000, "is_default": False},
                ],
                "addons": [
                    {"name": "Extra Sautéed Mushrooms", "price_minor": 4000},
                ],
            },
        ],
    },
    {
        "category_name": "Artisanal Wood-Fired Pizzas",
        "display_order": 3,
        "items": [
            {
                "name": "Finix Farmhouse Supreme Pizza",
                "description": "Hand-tossed crust, San Marzano tomato base, crunchy bell peppers, sweet corn, black olives, and mozzarella.",
                "price_minor": 38000,
                "prep_time": 16,
                "dietary": ["Vegetarian", "Popular"],
                "photo_url": "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Medium (9 inch)", "price_delta_minor": 0, "is_default": True},
                    {"name": "Large (12 inch)", "price_delta_minor": 15000, "is_default": False},
                ],
                "addons": [
                    {"name": "Extra Mozzarella", "price_minor": 6000},
                    {"name": "Garlic Butter Crust Dip", "price_minor": 4000},
                ],
            },
            {
                "name": "Fiery Peri-Peri Chicken Pizza",
                "description": "Tender peri-peri spiced roast chicken, red paprika, sliced jalapenos, and stringy fresh mozzarella.",
                "price_minor": 42000,
                "prep_time": 18,
                "dietary": ["Non-Veg", "Spicy"],
                "photo_url": "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Medium (9 inch)", "price_delta_minor": 0, "is_default": True},
                    {"name": "Large (12 inch)", "price_delta_minor": 16000, "is_default": False},
                ],
                "addons": [
                    {"name": "Spicy Chipotle Dip", "price_minor": 3500},
                    {"name": "Cheese Burst Crust", "price_minor": 7000},
                ],
            },
            {
                "name": "Classic Margherita Con Bufala",
                "description": "Italian tomato sauce, creamy buffalo mozzarella, sweet garden basil leaves, and cold-pressed extra virgin olive oil.",
                "price_minor": 34000,
                "prep_time": 14,
                "dietary": ["Vegetarian"],
                "photo_url": "https://images.unsplash.com/photo-1604382355076-af4b0eb60143?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Medium (9 inch)", "price_delta_minor": 0, "is_default": True},
                    {"name": "Large (12 inch)", "price_delta_minor": 14000, "is_default": False},
                ],
                "addons": [
                    {"name": "Fresh Basil Pesto Drizzle", "price_minor": 4000},
                ],
            },
        ],
    },
    {
        "category_name": "Crispy Sides & Fast Bites",
        "display_order": 4,
        "items": [
            {
                "name": "Peri-Peri Crinkle Fries",
                "description": "Golden crinkle-cut potatoes dusted in zesty African peri-peri spice mix, served with herb garlic dip.",
                "price_minor": 14000,
                "prep_time": 8,
                "dietary": ["Vegetarian", "Crispy"],
                "photo_url": "https://images.unsplash.com/photo-1576107232684-1279f3908594?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Regular Portion", "price_delta_minor": 0, "is_default": True},
                    {"name": "Mega Party Bucket", "price_delta_minor": 6000, "is_default": False},
                ],
                "addons": [
                    {"name": "Warm Cheesy Dip", "price_minor": 3000},
                ],
            },
            {
                "name": "Cheesy Jalapeño Poppers",
                "description": "Golden breaded crispy bites oozing with molten Monterey Jack cheese and diced pickled jalapenos.",
                "price_minor": 19000,
                "prep_time": 10,
                "dietary": ["Vegetarian"],
                "photo_url": "https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "6 Pieces", "price_delta_minor": 0, "is_default": True},
                    {"name": "10 Pieces", "price_delta_minor": 7000, "is_default": False},
                ],
                "addons": [
                    {"name": "Sweet Chili Garlic Dip", "price_minor": 2000},
                ],
            },
            {
                "name": "Crispy Buttermilk Chicken Tenders",
                "description": "Buttermilk-marinated tender chicken strips fried to a crunchy golden texture, served with honey mustard sauce.",
                "price_minor": 23000,
                "prep_time": 12,
                "dietary": ["Non-Veg", "Crispy"],
                "photo_url": "https://images.unsplash.com/photo-1562967914-608f82629710?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "4 Tenders", "price_delta_minor": 0, "is_default": True},
                    {"name": "8 Tenders Feast", "price_delta_minor": 11000, "is_default": False},
                ],
                "addons": [
                    {"name": "Honey Mustard Sauce", "price_minor": 2500},
                ],
            },
        ],
    },
    {
        "category_name": "Paninis, Wraps & Rolls",
        "display_order": 5,
        "items": [
            {
                "name": "Grilled Pesto & Bocconcini Panini",
                "description": "Fresh basil pesto, sweet bocconcini mozzarella, and sun-dried tomatoes pressed warm in artisanal ciabatta bread.",
                "price_minor": 22000,
                "prep_time": 10,
                "dietary": ["Vegetarian"],
                "photo_url": "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Artisanal Ciabatta", "price_delta_minor": 0, "is_default": True},
                    {"name": "Herbed Focaccia", "price_delta_minor": 2000, "is_default": False},
                ],
                "addons": [
                    {"name": "Extra Pesto Dip", "price_minor": 3000},
                ],
            },
            {
                "name": "Kolkata Kathi Paneer Roll",
                "description": "Flaky layered paratha wrapped with tandoori spiced paneer cubes, mint chutney, and tangy onion rings.",
                "price_minor": 18000,
                "prep_time": 9,
                "dietary": ["Vegetarian", "Popular"],
                "photo_url": "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Single Roll", "price_delta_minor": 0, "is_default": True},
                    {"name": "Double Roll Combo", "price_delta_minor": 9000, "is_default": False},
                ],
                "addons": [
                    {"name": "Spicy Mint Chutney", "price_minor": 1500},
                ],
            },
            {
                "name": "Smoked Chicken & Avocado Wrap",
                "description": "Shredded smoked chicken, ripe Hass avocado slices, crisp baby spinach, and house ranch dressing in a warm tortilla.",
                "price_minor": 25000,
                "prep_time": 11,
                "dietary": ["Non-Veg"],
                "photo_url": "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Plain Flour Tortilla", "price_delta_minor": 0, "is_default": True},
                    {"name": "Spinach Herb Tortilla", "price_delta_minor": 2000, "is_default": False},
                ],
                "addons": [
                    {"name": "Extra Avocado Slices", "price_minor": 4500},
                ],
            },
        ],
    },
    {
        "category_name": "Handcrafted Pastas & Bowls",
        "display_order": 6,
        "items": [
            {
                "name": "Creamy Truffle Penne Alfredo",
                "description": "Penne pasta tossed in rich parmesan garlic cream sauce infused with white truffle oil and fresh cracked pepper.",
                "price_minor": 32000,
                "prep_time": 14,
                "dietary": ["Vegetarian", "Chef's Special"],
                "photo_url": "https://images.unsplash.com/photo-1645112411341-6c4fd023714a?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Penne Rigate", "price_delta_minor": 0, "is_default": True},
                    {"name": "Gluten-Free Fusilli", "price_delta_minor": 4000, "is_default": False},
                ],
                "addons": [
                    {"name": "Herbed Garlic Bread", "price_minor": 4000},
                    {"name": "Aged Parmesan Shavings", "price_minor": 3000},
                ],
            },
            {
                "name": "Spicy Arrabbiata Fusilli",
                "description": "Fusilli pasta simmered in fiery San Marzano tomato coulis with garlic cloves, bird's eye chili, and basil leaves.",
                "price_minor": 29000,
                "prep_time": 12,
                "dietary": ["Vegetarian", "Spicy"],
                "photo_url": "https://images.unsplash.com/photo-1551183053-bf91a1d81141?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Medium Spicy", "price_delta_minor": 0, "is_default": True},
                    {"name": "Fiery Calabrian Spicy", "price_delta_minor": 1500, "is_default": False},
                ],
                "addons": [
                    {"name": "Garlic Bread Slices", "price_minor": 4000},
                ],
            },
            {
                "name": "Pesto Grilled Chicken Spaghetti",
                "description": "Al dente spaghetti tossed in genovese pine nut pesto, topped with herb-seared chicken breast and cherry tomatoes.",
                "price_minor": 36000,
                "prep_time": 15,
                "dietary": ["Non-Veg"],
                "photo_url": "https://images.unsplash.com/photo-1546549032-9571cd6b27df?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Standard Portion", "price_delta_minor": 0, "is_default": True},
                    {"name": "Extra Protein Portion", "price_delta_minor": 9000, "is_default": False},
                ],
                "addons": [
                    {"name": "Roasted Pine Nuts", "price_minor": 4000},
                ],
            },
        ],
    },
    {
        "category_name": "Refreshing Coolers & Mocktails",
        "display_order": 7,
        "items": [
            {
                "name": "Finix Virgin Mojito",
                "description": "Muddled fresh garden mint, Persian lime chunks, cane syrup, and sparkling soda served over crushed ice.",
                "price_minor": 16000,
                "prep_time": 5,
                "dietary": ["Vegetarian", "Bestseller"],
                "photo_url": "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Classic Lime & Mint", "price_delta_minor": 0, "is_default": True},
                    {"name": "Green Apple Infusion", "price_delta_minor": 2500, "is_default": False},
                ],
                "addons": [
                    {"name": "Extra Lime & Mint Garnish", "price_minor": 1500},
                ],
            },
            {
                "name": "Watermelon Basil Cooler",
                "description": "Freshly cold-pressed sweet watermelon juice with fragrant basil leaves, lemon squeeze, and Himalayan pink salt.",
                "price_minor": 17500,
                "prep_time": 6,
                "dietary": ["Vegetarian"],
                "photo_url": "https://images.unsplash.com/photo-1560512823-829485b8bf24?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Tall Glass (350ml)", "price_delta_minor": 0, "is_default": True},
                    {"name": "Sharing Jar (600ml)", "price_delta_minor": 6000, "is_default": False},
                ],
                "addons": [
                    {"name": "Basil Seed Boba", "price_minor": 2500},
                ],
            },
            {
                "name": "Blue Ocean Curacao Fizz",
                "description": "Vibrant blue curacao cooler infused with citrus lemon zest and effervescent sparkling soda.",
                "price_minor": 18500,
                "prep_time": 5,
                "dietary": ["Vegetarian"],
                "photo_url": "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Chilled Soda", "price_delta_minor": 0, "is_default": True},
                    {"name": "Tonic Water Twist", "price_delta_minor": 3000, "is_default": False},
                ],
                "addons": [
                    {"name": "Citrus Wheel Garnish", "price_minor": 1500},
                ],
            },
        ],
    },
    {
        "category_name": "Decadent Desserts & Bakes",
        "display_order": 8,
        "items": [
            {
                "name": "Belgian Sizzling Brownie & Gelato",
                "description": "Warm dark chocolate walnut fudge brownie served on a cast iron sizzler with vanilla bean gelato and hot fudge.",
                "price_minor": 22000,
                "prep_time": 8,
                "dietary": ["Vegetarian", "Bestseller"],
                "photo_url": "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Single Scoop Gelato", "price_delta_minor": 0, "is_default": True},
                    {"name": "Double Scoop Gelato", "price_delta_minor": 6000, "is_default": False},
                ],
                "addons": [
                    {"name": "Roasted Walnut & Almond Crumble", "price_minor": 3000},
                    {"name": "Extra Warm Fudge Shot", "price_minor": 2500},
                ],
            },
            {
                "name": "New York Baked Cheesecake",
                "description": "Dense, velvety Philadelphia cream cheese cake on a buttery graham cracker crust with wild berry compote.",
                "price_minor": 25000,
                "prep_time": 5,
                "dietary": ["Vegetarian"],
                "photo_url": "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "Single Slice", "price_delta_minor": 0, "is_default": True},
                    {"name": "Couple's Double Slice", "price_delta_minor": 14000, "is_default": False},
                ],
                "addons": [
                    {"name": "Wild Berry Compote", "price_minor": 3500},
                ],
            },
            {
                "name": "Nutella Stuffed Churros",
                "description": "Crispy Spanish churros dusted in cinnamon sugar, warm hazelnut Nutella filling, and dark chocolate dip.",
                "price_minor": 21000,
                "prep_time": 7,
                "dietary": ["Vegetarian"],
                "photo_url": "https://images.unsplash.com/photo-1624300629298-e9de39c13be5?w=800&auto=format&fit=crop&q=80",
                "variants": [
                    {"name": "4 Churros Sticks", "price_delta_minor": 0, "is_default": True},
                    {"name": "8 Churros Sticks Feast", "price_delta_minor": 10000, "is_default": False},
                ],
                "addons": [
                    {"name": "White Chocolate Dip", "price_minor": 3000},
                ],
            },
        ],
    },
]


async def seed_finix():
    async with AsyncSessionLocal() as session:
        # STRICT SAFETY CHECK: Find ONLY finix cafe
        res = await session.execute(
            select(Restaurant).where(Restaurant.slug == "finix")
        )
        finix = res.scalar_one_or_none()
        if not finix:
            print("❌ ERROR: Restaurant with slug 'finix' was not found in database!")
            return

        print(f"🔒 TARGET CONFIRMED: Seeding solely for '{finix.name}' (ID: {finix.id}, Slug: {finix.slug})")
        print("🛑 All other cafes in the database remain untouched.")

        # Delete only Finix's existing categories (cascades to items, assets, variants, addons)
        existing_cats = await session.execute(
            select(MenuCategory).where(MenuCategory.restaurant_id == finix.id)
        )
        for cat in existing_cats.scalars().all():
            await session.delete(cat)
        await session.commit()
        print("🧹 Cleaned Finix's old menu items.")

        total_items = 0
        total_cats = 0

        for cat_data in FINIX_MENU:
            category = MenuCategory(
                restaurant_id=finix.id,
                name=cat_data["category_name"],
                display_order=cat_data["display_order"],
                is_active=True,
            )
            session.add(category)
            await session.flush()
            total_cats += 1

            for item_data in cat_data["items"]:
                item = MenuItem(
                    restaurant_id=finix.id,
                    category_id=category.id,
                    name=item_data["name"],
                    description=item_data["description"],
                    price_minor=item_data["price_minor"],
                    currency=finix.currency or "INR",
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
                            restaurant_id=finix.id,
                            menu_item_id=item.id,
                            asset_type=AssetType.IMAGE,
                            provider_url=item_data["photo_url"],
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
                        )
                    )

        await session.commit()
        print("\n" + "=" * 50)
        print("🎉 FINIX MENU SEEDED SUCCESSFULLY!")
        print("=" * 50)
        print(f"  Restaurant : {finix.name} ({finix.slug})")
        print(f"  Categories : {total_cats} categories (Display orders 1 to 8)")
        print(f"  Total Items: {total_items} items (Exactly 3 per category)")
        print("=" * 50 + "\n")


if __name__ == "__main__":
    asyncio.run(seed_finix())
