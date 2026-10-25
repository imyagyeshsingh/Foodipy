#!/usr/bin/env python3
"""
Foodipy - Platform Super-Admin CLI
Used ONLY by the platform administrator to onboard new cafes.
Users and cafe owners cannot self-onboard or self-register.
"""

import argparse
import asyncio
import sys
from pathlib import Path

# Add project root to sys.path
root_dir = Path(__file__).resolve().parent.parent.parent.parent
sys.path.insert(0, str(root_dir))

from sqlalchemy import select
from services.api.app.db.session import AsyncSessionLocal
from services.api.app.models.tenant import MemberRole, Restaurant, RestaurantMember, RestaurantStatus


async def onboard_cafe(name: str, slug: str, pin: str, currency: str):
    clean_name = name.strip()
    clean_slug = slug.strip().lower()
    clean_pin = pin.strip()
    clean_currency = currency.strip().upper()

    async with AsyncSessionLocal() as db:
        # Check if slug exists
        existing = await db.execute(select(Restaurant).where(Restaurant.slug == clean_slug))
        if existing.scalar_one_or_none():
            print(f"\n❌ ERROR: Cafe with identifier '{clean_slug}' already exists!")
            return False

        restaurant = Restaurant(
            name=clean_name,
            slug=clean_slug,
            currency=clean_currency,
            status=RestaurantStatus.ACTIVE,
            settings={"access_pin": clean_pin},
        )
        db.add(restaurant)
        await db.flush()

        user_id = f"owner_{clean_slug}"
        member = RestaurantMember(
            restaurant_id=restaurant.id,
            user_id=user_id,
            role=MemberRole.OWNER,
            is_active=True,
        )
        db.add(member)
        await db.commit()

        print("\n" + "=" * 50)
        print("🎉 CAFE ONBOARDED SUCCESSFULLY (SUPER-ADMIN)")
        print("=" * 50)
        print(f"  Cafe Name    : {clean_name}")
        print(f"  Cafe ID (Slug): {clean_slug}")
        print(f"  Secret PIN   : {clean_pin}")
        print(f"  Currency     : {clean_currency}")
        print(f"  Database ID  : {restaurant.id}")
        print(f"  Owner Auth ID: {user_id}")
        print("-" * 50)
        print("📋 Credentials to give to the Cafe Owner:")
        print(f"   Portal URL: http://localhost:3001/login")
        print(f"   Cafe ID   : {clean_slug}")
        print(f"   Secret PIN: {clean_pin}")
        print("=" * 50 + "\n")
        return True


def main():
    parser = argparse.ArgumentParser(description="Onboard a new cafe (Super-Admin only)")
    parser.add_argument("name", help="Cafe / Restaurant Name (e.g. 'Royal Velvet Cafe')")
    parser.add_argument("slug", help="Unique URL slug / handle (e.g. 'royal-velvet')")
    parser.add_argument("--pin", default="1234", help="Secret 4-digit PIN for the cafe owner (default: 1234)")
    parser.add_argument("--currency", default="INR", help="Currency code (e.g. INR, USD, EUR, GBP)")

    args = parser.parse_args()
    asyncio.run(onboard_cafe(args.name, args.slug, args.pin, args.currency))


if __name__ == "__main__":
    main()
