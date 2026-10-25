"""Reset script to completely wipe all dummy and test data from the database.

Leaves the schema and Alembic migrations intact, resulting in a 100% empty,
production-ready database.
"""

import asyncio
from sqlalchemy import text
from services.api.app.db.session import engine


TABLES_TO_TRUNCATE = [
    "item_reviews",
    "item_reactions",
    "payment_audit_events",
    "payments",
    "order_status_history",
    "order_items",
    "orders",
    "menu_item_addons",
    "menu_item_assets",
    "menu_item_variants",
    "menu_item_videos",
    "menu_items",
    "menu_categories",
    "table_sessions",
    "restaurant_tables",
    "restaurant_members",
    "restaurants",
]


async def reset_database():
    print("🧹 Truncating all application tables (preserving schema & migrations)...")
    truncate_stmt = "TRUNCATE TABLE " + ", ".join(TABLE_NAME for TABLE_NAME in TABLES_TO_TRUNCATE) + " CASCADE;"
    
    async with engine.begin() as conn:
        await conn.execute(text(truncate_stmt))
    
    print("✅ All tables truncated.")
    
    async with engine.connect() as conn:
        total = 0
        for table in TABLES_TO_TRUNCATE:
            cnt = (await conn.execute(text(f"SELECT count(*) FROM {table}"))).scalar()
            total += cnt
            print(f"  - {table}: {cnt} rows")
            
        print(f"\n🎉 Total rows remaining in application tables: {total}")
        print("Database is 100% clean and ready for production tenant onboarding.")


if __name__ == "__main__":
    asyncio.run(reset_database())
