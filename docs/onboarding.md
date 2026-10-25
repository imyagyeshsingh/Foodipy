# Cafe Onboarding Guide
## Foodipy — Platform Administration Manual

This document explains how platform administrators onboard new cafes and provide access credentials to cafe owners.

---

## 1. Overview & Security Architecture

- **Public Self-Registration is Disabled**: To maintain complete multi-tenant security and ensure only authorized/paying clients receive access, public self-onboarding is permanently blocked.
- **Admin-Controlled Onboarding**: Only you (the platform administrator) can create and activate new cafes.
- **Cryptographic Multi-Tenant Isolation**: Each cafe receives a dedicated owner account (`owner_<slug>`) and an isolated database scope. Cafe owners can never see, edit, or access another cafe's tables, menu items, or orders.

---

## 2. How to Onboard a New Cafe

Run the Super-Admin CLI tool from the `services/api` directory:

```bash
cd services/api
./.venv/bin/python scripts/onboard_cafe.py "<Cafe Name>" "<slug>" --pin "<4-digit-pin>" --currency "<Currency>"
```

### Parameter Reference

| Parameter | Required | Description | Example |
| :--- | :--- | :--- | :--- |
| `name` | **Yes** | Full public name of the cafe | `"Velvet Roast Cafe"` |
| `slug` | **Yes** | Unique URL handle & login identifier (lowercase, no spaces) | `"velvet-roast"` |
| `--pin` | Optional | 4-digit secret PIN chosen by or assigned to the owner (default: `1234`) | `--pin "7890"` |
| `--currency` | Optional | Currency code: `INR`, `USD`, `EUR`, `GBP`, `AED`, `CAD` (default: `INR`) | `--currency "INR"` |

---

## 3. Real Examples

### Example A: Onboarding an Indian Cafe (INR)
```bash
cd services/api
./.venv/bin/python scripts/onboard_cafe.py "Spice & Savor Bistro" "spice-savor" --pin "4521" --currency "INR"
```

### Example B: Onboarding a US/International Cafe (USD)
```bash
cd services/api
./.venv/bin/python scripts/onboard_cafe.py "Ocean Breeze Lounge" "ocean-breeze" --pin "8899" --currency "USD"
```

### Example C: Quick Onboarding with Default PIN
```bash
cd services/api
./.venv/bin/python scripts/onboard_cafe.py "Green Bean Coffee" "green-bean"
```
*(Uses default PIN: `1234` and currency: `INR`)*

---

## 4. What to Send to the Cafe Owner

Once the script completes, send the following message to the cafe owner via WhatsApp, Email, or SMS:

```text
Welcome to foodipy!

Your cafe dashboard has been activated. Here are your credentials:

- Partner Portal: http://localhost:3001/login  (or your live domain)
- Cafe Identifier: <slug>
- Secret PIN: <pin>

Instructions:
1. Open the portal link above.
2. Enter your Cafe Identifier and PIN, then click "Enter Cafe Dashboard".
3. Add your categories and menu items under "Menu & 3D Assets".
4. Create your tables and download your QR codes under "Tables & QR".
```

---

## 5. What the Cafe Owner Does in Their Dashboard

Once logged in, the owner has full access to manage their venue:

### 1. Menu & 3D Asset Management (`/admin/menu`)
- **Add Dishes**: Click **"Add Dish"** to create menu items.
- **Starter Categories**: If starting fresh, owners can click 1-click popular category presets (`+ Fresh Juices`, `+ Pastas & Pizzas`, `+ Shakes`, etc.) or type any custom category.
- **Interactive 3D Models**: Link any `.glb` 3D model to showcase interactive dishes that customers can rotate in 360 degrees.
- **Social Video Reels**: Embed Instagram Reels or YouTube Shorts preparation videos without raw file uploads.

### 2. Table QR Codes (`/admin/tables`)
- **Create Tables**: Click **"+ Add New Table"** (e.g. Table 1, Table 2, Patio A).
- **Print Standees**: Click **"View / Print QR"** on any table to print high-resolution branded QR codes for dining tables.

### 3. Kitchen Live Orders (`/admin/orders`)
- Real-time incoming orders from dining tables stream via WebSockets.
- Kitchen staff can accept tickets, advance cooking states (`NEW` → `PREPARING` → `READY` → `SERVED`), and record cash/UPI settlements.

---

## 6. How Customers Dine (No App Required)

1. The customer sits at Table 5 and scans the table's QR standee with their smartphone camera.
2. Their browser immediately opens the cafe's custom interactive 3D menu (`/menu/<qr_token>`).
3. No app install or login is required for diners.
4. Orders placed at the table instantly ring on the cafe owner's `/admin/orders` dashboard.

---

## 7. Changing a Cafe's PIN or Settings

If a cafe owner requests to change their PIN, run this command:

```bash
cd services/api
./.venv/bin/python -c "
import asyncio
from services.api.app.db.session import AsyncSessionLocal
from sqlalchemy import select
from services.api.app.models.tenant import Restaurant

async def update_pin(slug, new_pin):
    async with AsyncSessionLocal() as db:
        res = await db.execute(select(Restaurant).where(Restaurant.slug == slug))
        r = res.scalar_one_or_none()
        if not r:
            print(f'Cafe {slug} not found')
            return
        settings = dict(r.settings or {})
        settings['access_pin'] = str(new_pin)
        r.settings = settings
        await db.commit()
        print(f'PIN for {slug} updated successfully to {new_pin}')

asyncio.run(update_pin('SLUG_HERE', 'NEW_PIN_HERE'))
"
```
