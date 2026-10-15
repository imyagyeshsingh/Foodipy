# Project Implementation Phases
## Interactive 3D QR Ordering Platform for Cafes & Small Restaurants

**Document Version:** 1.0  
**Associated Documents:** [PRD.md](file:///Users/ashusingh/Desktop/Restaurant%20Project/PRD.md) · [TRD.md](file:///Users/ashusingh/Desktop/Restaurant%20Project/TRD.md) · [architecture.md](file:///Users/ashusingh/Desktop/Restaurant%20Project/architecture.md)  
**Target:** 5–20 pilot restaurants · Multi-tenant web platform  

---

## Roadmap Overview

```text
Phase 1: Foundation & Monorepo Setup
   │
Phase 2: Multi-Tenancy, Auth & Table QR System
   │
Phase 3: Menu Management, 3D Assets & Video Pipeline
   │
Phase 4: Cart & Server-Authoritative Order Engine
   │
Phase 5: Real-Time Engine & Live Operations Dashboard
   │
Phase 6: Offline Payments & Immutable Audit Trail
   │
Phase 7: Live Item Ratings, Reactions & Feedback
   │
Phase 8: End-to-End Testing, Security Audit & Deployment Readiness
```

---

## Phase 1: Foundation & Monorepo Setup

### Objective
Establish the repository structure, developer tooling, environment configuration, and clean base skeletons for both the backend (FastAPI) and frontend (Next.js).

### Key Deliverables
- [x] **Monorepo Directory Layout**:
  - `apps/web`: Next.js (App Router, TypeScript, Tailwind CSS)
  - `services/api`: FastAPI (Python 3.11+, Pydantic v2, SQLAlchemy 2.x, Alembic)
  - `docs`: Architecture & specifications
- [x] **Backend Baseline**:
  - Structured application layout (`core/`, `db/`, `models/`, `schemas/`, `api/`, `services/`, `websocket/`)
  - Centralized settings via `pydantic-settings` reading from `.env`
  - SQLAlchemy async engine, session factory, and declarative Base
  - Alembic configuration with initial migration harness
  - Health check endpoints: `/health` (liveness) and `/ready` (readiness with DB check)
  - Pytest setup with `httpx.AsyncClient` (3/3 tests passing)
- [x] **Frontend Baseline**:
  - Next.js 16+ with App Router and TypeScript
  - Tailwind CSS configured with custom color tokens and typography for premium aesthetic
  - Core layouts: Customer mobile layout and Restaurant desktop/tablet dashboard layout
  - Standard API client utility with error handling and typing
- [x] **Local Environment**:
  - `docker-compose.yml` for local PostgreSQL & Redis
  - Native PostgreSQL database `restaurant_db` verified and connected
  - `.env.example` templates for both web and API services

### Verification Checkpoint
- PostgreSQL connected and active.
- FastAPI backend starts and passes `/health` and `/ready` test cases (`pytest` 3/3 passed).
- Next.js compiles with zero type errors (`next build` 4/4 static pages generated).

---

## Phase 2: Multi-Tenancy, Auth & Table QR System

### Objective
Implement multi-tenant isolation, user authentication & RBAC for restaurant staff, and the table QR code generation and resolution pipeline.

### Key Deliverables
- [x] **Database Entities & Migrations**:
  - `restaurants`: UUID, name, slug, settings, timestamps
  - `restaurant_members`: user_id, restaurant_id, role (`OWNER`, `MANAGER`, `STAFF`), status
  - `restaurant_tables`: UUID, restaurant_id, table_number, qr_token (cryptographically random slug), is_active
  - `table_sessions`: table_id, session_token, status, timestamps
  - Alembic migration `1b41982a6369_create_tenants_and_tables.py` applied to PostgreSQL
- [x] **Authentication & Security**:
  - `get_current_user` dependency verifying bearer tokens and user ID headers
  - `get_tenant_context` dependency enforcing active membership and tenant scoping
  - Strict multi-tenant query isolation preventing cross-tenant data leaks and IDOR attacks
- [x] **Table & QR Management APIs**:
  - `POST /api/v1/restaurant/onboard`: Initial restaurant creation and OWNER assignment
  - `GET /api/v1/restaurant/me`: Profile and role resolution
  - `POST /api/v1/restaurant/tables`: Create table and generate cryptographically unguessable QR token
  - `GET /api/v1/restaurant/tables`: Scoped table listing
  - `PATCH /api/v1/restaurant/tables/{table_id}`: Active toggle, name edit, and QR token cycling
  - `DELETE /api/v1/restaurant/tables/{table_id}`: Table deletion
  - `GET /api/v1/public/tables/{qr_token}/context`: Public customer QR resolution endpoint
- [x] **Frontend Experiences**:
  - Restaurant dashboard: Table management view (`/admin/tables`) with live status, table creation modal, and printable QR code badges with restaurant branding
  - Customer mobile entry: Route `/menu/[qr_token]` resolving table and restaurant context with fallback error screen for invalid/inactive codes
  - Interactive portal navigation in `app/page.tsx`

### Verification Checkpoint
- Cross-tenant authorization tests confirm Tenant A cannot read or modify Tenant B's tables (`pytest` passed).
- Accessing a random invalid or inactive QR token returns a 404 / 400 error.
- Valid QR token resolves accurate restaurant identity and table information (`/menu/[qr_token]` returns HTTP 200).

---

## Phase 3: Menu Management, 3D Assets & Social Video Integration (Instagram / YouTube)

### Objective
Build category and menu item management, integer-based currency pricing, CDN media integration for images and 3D models, interactive 3D model rendering, and seamless embedding of existing preparation videos from the restaurant's Instagram and YouTube channels.

### Key Deliverables
- [ ] **Database Entities & Migrations**:
  - `menu_categories`: id, restaurant_id, name, display_order, is_active
  - `menu_items`: id, restaurant_id, category_id, name, description, price (in minor units, e.g. paise), is_available, prep_time_minutes, dietary_flags
  - `menu_item_variants` & `menu_item_addons`: options and add-on price adjustments
  - `menu_item_assets`: id, menu_item_id, asset_type (`IMAGE`, `MODEL_3D`), provider_url, file_size, metadata (for uploaded images & GLB 3D models)
  - `menu_item_videos`: id, menu_item_id, platform (`INSTAGRAM_REEL`, `YOUTUBE_VIDEO`, `YOUTUBE_SHORTS`), source_url, embed_id/code, is_active (no file upload required; leverages existing social videos)
- [ ] **Menu APIs**:
  - Public: `GET /api/v1/public/restaurants/{slug}/menu` (optimized, active items, cached aggregates, 3D assets, social video links)
  - Staff: Full CRUD for categories, items, variants, 3D assets, and Instagram/YouTube preparation video links
- [ ] **Media & Social Video Pipeline**:
  - Direct signed upload URL generator or authenticated handler for 3D GLB models and photos (Cloudinary/S3)
  - URL parser & validator for Instagram Reels/Posts and YouTube URLs/Shorts
  - Ownership validation ensuring uploaded 3D assets and video links attach strictly to the tenant's item
- [ ] **Frontend Customer Menu**:
  - Responsive, mobile-first menu view with category sticky navigation
  - Dish cards displaying photo, price, prep time, availability, and rating badge
  - Dish Detail Modal with lazy-loaded 3D viewer & embedded social video player
- [ ] **Interactive 3D & Social Video Player Components**:
  - Three.js / React Three Fiber GLB viewer with touch orbit, zoom, loading spinner, and fallback static image on load error
  - Responsive Social Video Embed component: On-demand loading of Instagram Reel / YouTube embed with privacy-friendly placeholders (prevents unnecessary third-party script loading until user clicks to play)

### Verification Checkpoint
- Staff can attach images, 3D models (`.glb`), and paste an Instagram Reel or YouTube URL for an item.
- Customer menu loads quickly without downloading heavy media up front.
- 3D models render smoothly on mobile browsers with fallback images.
- Social preparation video embeds load and play on demand when the diner opens the dish details.

---

## Phase 4: Cart & Server-Authoritative Order Engine

### Objective
Create an intuitive mobile cart experience and a bulletproof, idempotent, atomic order submission backend with historical price/option snapshots.

### Key Deliverables
- [ ] **Database Entities & Migrations**:
  - `orders`: UUID, restaurant_id, table_id (nullable for takeaway), order_code, source (`QR`, `WAITER`, `COUNTER`), status (`NEW`), payment_status (`UNPAID`), currency, subtotal, tax, total (all minor units), idempotency_key, created_at
  - `order_items`: id, order_id, menu_item_id, item_name_snapshot, unit_price_snapshot, quantity, options_snapshot, line_total, special_instructions
  - `order_status_history`: order_id, prior_status, new_status, changed_by, reason, timestamp
- [ ] **Backend Order Processing Engine**:
  - Server-authoritative price & availability calculation (client prices are completely untrusted)
  - Idempotent order submission via `POST /api/v1/public/orders` using `X-Idempotency-Key`
  - Atomic database transaction creating order and line-item snapshots
  - Generation of secure, unguessable `public_order_token` for customer tracking
  - Staff verbal order entry endpoint: `POST /api/v1/restaurant/orders` (supports `WAITER` and `COUNTER` sources)
- [ ] **Frontend Cart & Checkout**:
  - Local cart state with quantity controls, selected options, and notes
  - Validation against server price preview
  - Order submission screen with loading states and retry safety
  - Customer Order Confirmation & live tracking view (`/orders/[public_order_token]`)
- [ ] **Waiter / Staff Order Entry UI**:
  - Fast-ordering keypad/table selector in the Restaurant portal for table-side staff order taking

### Verification Checkpoint
- Multiple clicks on "Place Order" with the same idempotency key create only one single order.
- Manipulating client payload prices does not affect backend calculations.
- Order items retain original prices and options even if the menu price is changed later.

---

## Phase 5: Real-Time Engine & Live Operations Dashboard

### Objective
Implement WebSocket communication for instantaneous order routing from customer tables to kitchen and waiter screens, with reliable reconnect recovery.

### Key Deliverables
- [ ] **WebSocket Infrastructure**:
  - FastAPI WebSocket endpoint: `/ws/restaurant/{restaurant_id}` (authenticated) and `/ws/orders/{public_order_token}` (customer tracking)
  - In-process Connection Manager supporting room subscriptions (scoping events by restaurant)
  - "Persist-Before-Publish" lifecycle pattern: Commit DB transaction -> Emit event
  - Structured event schemas: `ORDER_CREATED`, `ORDER_STATUS_UPDATED`, `PAYMENT_STATUS_UPDATED`
- [ ] **Order Lifecycle State Machine**:
  - Legal status transitions: `NEW` ➔ `ACCEPTED` ➔ `PREPARING` ➔ `READY` ➔ `SERVED` ➔ `CANCELLED`
  - Validation endpoint: `PATCH /api/v1/restaurant/orders/{order_id}/status`
- [ ] **Restaurant Live Operations Dashboard**:
  - Incoming live orders board with audio chime and visual indicators
  - Kitchen View (orders organized by status and elapsed wait time)
  - Table-view filter and status action buttons (Accept, Start Prep, Ready, Served)
- [ ] **Customer Live Tracking & State Reconciliation**:
  - Real-time status tracker on customer phone
  - Automatic reconnection logic: On socket drop/reconnect, fetch current state via `GET /api/v1/public/orders/{token}`

### Verification Checkpoint
- Placing a QR order causes it to appear on the restaurant dashboard in under 1 second.
- Changing status on the restaurant dashboard immediately updates the customer's phone.
- Disconnecting the network and reconnecting reloads the correct authoritative state without lost or corrupted data.

---

## Phase 6: Offline Payments & Immutable Audit Trail

### Objective
Build the staff-facing payment recording system with strict separation between food preparation status and payment status, backed by an immutable audit log.

### Key Deliverables
- [ ] **Database Entities & Migrations**:
  - `payments`: id, restaurant_id, order_id, amount (minor units), method (`CASH`, `UPI_DIRECT`, `CARD_TERMINAL`, `OTHER`), status (`PAID`), recorded_by (user_id), paid_at
  - `payment_audit_events`: id, payment_id, order_id, actor_id, action (`RECORDED`, `CORRECTED`, `VOIDED`), before_state, after_state, reason, timestamp
- [ ] **Payment Business Logic & APIs**:
  - Separate payment status: `UNPAID`, `PARTIALLY_PAID`, `PAID`
  - Balance validation: Prevent recording more than outstanding balance unless authorized
  - Endpoint: `POST /api/v1/restaurant/orders/{order_id}/payments`
  - Endpoint: `POST /api/v1/restaurant/orders/{order_id}/payments/{payment_id}/void`
  - Real-time broadcast: `PAYMENT_STATUS_UPDATED`
- [ ] **Restaurant Payment UI**:
  - Payment modal on order card: Quick buttons for exact cash, card terminal, or direct UPI
  - Visual distinction on orders: Clear badges for `SERVED (UNPAID)` vs `SERVED (PAID)`
  - Payment settlement summary and audit history drawer

### Verification Checkpoint
- An order can be `SERVED` while remaining `UNPAID`.
- An order can be marked `PAID` before food is `SERVED`.
- Every recorded or voided payment creates an immutable entry in `payment_audit_events`.

---

## Phase 7: Live Item Ratings, Reactions & Customer Feedback

### Objective
Enable post-service diner ratings (1–5 stars) and emoji reactions with fraud prevention, live aggregate synchronization, and owner moderation.

### Key Deliverables
- [ ] **Database Entities & Migrations**:
  - `item_reviews`: id, restaurant_id, menu_item_id, order_item_id, rating (1–5), review_text, is_flagged, created_at, updated_at
  - `item_reactions`: id, restaurant_id, menu_item_id, order_item_id, reaction (`LOVE`, `TASTY`, `LIKE`, `AVERAGE`, `DISLIKE`), created_at
  - Aggregation triggers or service functions calculating `average_rating`, `review_count`, and reaction tallies
- [ ] **Eligibility & Feedback APIs**:
  - Eligibility verification: Customer can only rate/react to items from orders that have been `SERVED`
  - Rate limiting & uniqueness: 1 rating and 1 reaction per order item (editable by customer, no vote inflation)
  - Endpoints: `POST /api/v1/public/orders/{order_id}/reviews` and `POST /api/v1/public/menu-items/{item_id}/reactions`
  - WebSocket event broadcast: `ITEM_RATING_AGGREGATE_UPDATED`, `ITEM_REACTION_AGGREGATE_UPDATED`
  - Owner moderation: `POST /api/v1/restaurant/reviews/{review_id}/flag` (hides offensive text; does not falsify rating math)
- [ ] **Customer UI Feedback Experience**:
  - Post-dining feedback banner on order status page after items are marked `SERVED`
  - Interactive star picker and one-tap emoji reaction selector
  - Real-time animated rating counter and reaction pills on menu item cards

### Verification Checkpoint
- Unserved orders cannot submit reviews.
- Repeated reaction clicks update the existing choice rather than artificially inflating the counter.
- Connected diner menus update star rating averages and reaction counts in real time.

---

## Phase 8: End-to-End Testing, Security Audit & Pilot Deployment Readiness

### Objective
Perform end-to-end user journey validation, security hardening, performance profiling, and production environment setup.

### Key Deliverables
- [ ] **Automated Test Suite**:
  - Comprehensive unit tests: Price calculations, status state transitions, payment balance rules
  - Integration tests: Complete order lifecycle, WebSocket reconnection recovery, out-of-order event handling
  - Multi-tenant security tests: Attempted cross-tenant access to orders, tables, and settings rejected with 403/404
- [ ] **Performance & Mobile Optimization**:
  - Lighthouse mobile audit: Fast LCP on 4G network profiles
  - 3D asset optimization: Gzip/Brotli compression, lazy geometry loading
  - Error boundaries and user-friendly offline toast alerts
- [ ] **Production Infrastructure & CI/CD**:
  - Production Dockerfile and Render deployment blueprint for FastAPI backend
  - Vercel deployment configuration for Next.js web application
  - Neon PostgreSQL connection pooler (PgBouncer) configuration
  - Documented automated backup & recovery verification runbook

### Verification Checkpoint
- All test suites pass cleanly.
- End-to-end pilot rehearsal succeeds: Table QR scan ➔ 3D browsing ➔ Order ➔ Kitchen live alert ➔ Preparation updates ➔ Offline payment recording ➔ Served item feedback.
- Application passes security and tenant isolation review.

---

## Execution Status Tracker

| Phase | Description | Status | Target Date / Milestone |
|---|---|---|---|
| **Phase 1** | Foundation & Monorepo Setup | ✅ Completed | Baseline Verified |
| **Phase 2** | Multi-Tenancy, Auth & Table QR System | ✅ Completed | Fully Verified |
| **Phase 3** | Menu Management, 3D Assets & Video Pipeline | ⏳ Ready to Start | Sprint 3 |
| **Phase 4** | Cart & Server-Authoritative Order Engine | ⏹ Pending | Sprint 4 |
| **Phase 5** | Real-Time Engine & Live Operations Dashboard | ⏹ Pending | Sprint 5 |
| **Phase 6** | Offline Payments & Immutable Audit Trail | ⏹ Pending | Sprint 6 |
| **Phase 7** | Live Item Ratings, Reactions & Feedback | ⏹ Pending | Sprint 7 |
| **Phase 8** | Testing, Security & Pilot Deployment | ⏹ Pending | Sprint 8 |
