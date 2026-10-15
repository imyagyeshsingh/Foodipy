# System Architecture
## Interactive 3D QR Ordering Platform

**Version:** 1.0  
**Date:** 14 October 2026  
**Initial target:** 5–20 restaurants

---

## 1. Overview

The platform is a multi-tenant web application for cafe and small restaurant ordering. It has two main interfaces—Customer and Restaurant—sharing a FastAPI backend, PostgreSQL database, real-time event channel, and media storage.

The Customer interface is opened by scanning a table QR code. The Restaurant interface is authenticated and includes order management, waiter-entered orders, menu/media management, table QR management, customer feedback, and offline payment recording.

Online payment processing is explicitly out of scope for the initial MVP.

## 2. Architecture Principles

1. **Two main interfaces:** Customer and Restaurant; waiter and kitchen workflows are sections within Restaurant.
2. **Single source of truth:** PostgreSQL is authoritative for orders, menu, reviews, and payments.
3. **Multi-tenancy:** Every restaurant's records are isolated by restaurant scope.
4. **Persist before publish:** Save a transaction before emitting real-time events.
5. **Recoverable real-time:** WebSocket messages improve responsiveness; clients fetch current state after reconnecting.
6. **Server-authoritative business rules:** Price, permissions, status transitions, eligibility, and payment state are validated on the backend.
7. **Media off the database:** Images, videos, and 3D files are stored by a media/object-storage provider; the database stores metadata.
8. **Progressive enhancement:** Menu remains usable when a 3D model cannot load.
9. **Start simple, scale deliberately:** One web application, one backend service, and managed PostgreSQL are sufficient starting points if tests confirm capacity.
10. **No online payments:** Payment records document money received directly by the restaurant.

## 3. High-Level Architecture

```text
                  ┌────────────────────────────┐
                  │ Customer phone/browser     │
                  │ QR menu · cart · reviews   │
                  └──────────────┬─────────────┘
                                 │ HTTPS / WSS
                  ┌──────────────▼─────────────┐
                  │ Restaurant browser/tablet  │
                  │ Orders · menu · tables     │
                  │ feedback · payment records │
                  └──────────────┬─────────────┘
                                 │ HTTPS / WSS
                  ┌──────────────▼─────────────┐
                  │ Next.js web application    │
                  │ Customer + Restaurant UI  │
                  └──────────────┬─────────────┘
                                 │ REST + WebSocket
                  ┌──────────────▼─────────────┐
                  │ FastAPI application        │
                  │ Auth · tenant scope        │
                  │ order/menu/review/payment  │
                  │ business rules · events    │
                  └───────┬──────────┬────────┘
                          │          │
             ┌────────────▼───┐  ┌───▼────────────────┐
             │ PostgreSQL     │  │ Media provider/CDN │
             │ source of truth│  │ images, GLB, video │
             └────────────────┘  └────────────────────┘
```

The diagram is logical: browsers connect to the deployed frontend and backend endpoints as configured. The Next.js frontend does not need to proxy every request; direct browser-to-FastAPI requests are acceptable with a strict CORS allowlist. A backend-for-frontend proxy may be introduced if authentication or deployment needs justify it.

## 4. Deployment View

Suggested initial managed deployment:
- **Frontend:** Vercel or equivalent Next.js host.
- **Backend:** Render or equivalent always-available Python host supporting WebSockets.
- **Database:** Neon or another managed PostgreSQL provider with suitable backup/recovery features.
- **Media:** Cloudinary or compatible object storage/CDN.
- **Authentication:** Clerk or equivalent; provider and verification method must be confirmed before implementation.
- **Domain:** A stable branded domain.

Possible domains:
- `menu.<brand-domain>` for customer menu links.
- `app.<brand-domain>` for the Restaurant interface.
- `api.<brand-domain>` for FastAPI.

The QR code should point to a stable branded URL or stable route, not a transient preview/deployment URL.

## 5. Interface Architecture

### 5.1 Customer interface
Responsibilities:
- Resolve restaurant and table context from a QR token.
- Retrieve public menu data.
- Display categories and menu items.
- Lazily load 3D models and preparation videos.
- Show rating/reaction aggregates.
- Maintain cart state and submit orders.
- Show order confirmation and status.
- Submit eligible reviews/reactions.

Customer access should not require an account for basic ordering. To safely associate reviews with a purchase, the system needs an eligibility mechanism, such as an unguessable order-item review token or a verified session/receipt flow. Do not assume a browser-provided table number proves that a purchase occurred.

### 5.2 Restaurant interface
Responsibilities:
- Authenticate owner/staff.
- Load only authorized restaurant data.
- Show live orders and recover current state after reconnect.
- Create staff-entered orders.
- Validate permitted order-status transitions.
- Manage menu items, variants, prices, and availability.
- Upload/manage media.
- Manage tables and QR identifiers.
- Review ratings/reactions and flag inappropriate content.
- Record offline payments with an audit trail.

Waiter order entry and kitchen preparation are internal views of this interface.

## 6. Backend Module Boundaries

Suggested FastAPI modules:
- `auth`: token verification, principal mapping, permissions.
- `restaurants`: restaurant profile and tenant context.
- `tables`: table lifecycle, QR token resolution, sessions.
- `menu`: categories, items, variants, availability and pricing.
- `assets`: upload authorization, asset metadata and provider integration.
- `orders`: customer and staff order creation, retrieval, idempotency.
- `order_status`: transition rules and status history.
- `reviews`: rating eligibility, written reviews, moderation state.
- `reactions`: emoji reaction policy and aggregates.
- `payments`: manual/offline payment recording and audit.
- `realtime`: WebSocket connection manager and event schemas.
- `reports`: basic operational summaries.
- `health`: liveness/readiness endpoints.

Keep the business logic in service/domain functions, with API routers focused on HTTP validation and response handling.

## 7. Core Data Relationships

```text
Restaurant
 ├── RestaurantMembers ─── User identity
 ├── Tables ─── TableSessions
 ├── MenuCategories
 │    └── MenuItems
 │         ├── MenuItemAssets (image / 3D / video)
 │         ├── Variants / Add-ons
 │         ├── ItemReviews
 │         └── ItemReactions
 └── Orders
      ├── OrderItems ─── eligible review references
      ├── OrderStatusHistory
      ├── Payments
      └── PaymentAuditEvents
```

All tenant-owned records must be scoped to a restaurant, directly or through a constrained parent relationship. Use foreign keys and appropriate unique constraints. Money is stored as integer minor units, such as paise, with a currency code.

## 8. Order Lifecycle

### Customer QR order
1. Customer scans QR and opens the stable menu route.
2. Backend resolves the QR token to an active restaurant/table.
3. Customer browses the current menu.
4. Customer submits item identifiers, quantities, options, instructions, and an idempotency key.
5. Backend validates table context, item availability, options, quantity bounds, and current prices.
6. Backend creates order and order items in one database transaction, including price/name snapshots.
7. After commit, backend emits `ORDER_CREATED`.
8. Customer receives a durable order reference and can query current status.
9. Restaurant dashboard receives the event or recovers the order through its orders API.
10. Staff updates order status; backend records status history and emits an update.
11. Customer sees the current status.
12. After service, eligible customer may submit item feedback.
13. Restaurant receives payment directly and authorized staff record it separately.

### Staff-entered order
1. Authorized staff selects a table or allowed counter order.
2. Staff selects items from the current menu.
3. Backend performs the same price, availability, and permission checks.
4. Order is saved with source `WAITER` or `COUNTER`.
5. It enters the same order/status/payment workflows as a QR order.

## 9. Order Consistency and Real-Time Design

PostgreSQL is authoritative. WebSocket events are best-effort live notifications unless a durable event mechanism is implemented.

Recommended baseline:
- Commit state before emitting event.
- Give events an event ID and timestamp; include entity version/sequence where useful.
- Keep event payloads small and avoid sensitive data.
- Clients deduplicate events and do not assume ordering across reconnects.
- On connection, reconnect, or detected event gap, fetch current state through REST.
- Use idempotency keys for order creation.
- Use a transactional outbox before promising durable event delivery at higher reliability levels.

A single backend process can initially use an in-process WebSocket connection manager. If multiple instances are deployed, in-process broadcasts will not reach connections on other instances. Add Redis Pub/Sub or an appropriate shared messaging layer before multi-instance scaling.

## 10. Rating and Reaction Architecture

- Persist individual eligible reviews/reactions in PostgreSQL.
- Maintain aggregates with transactional recalculation or a carefully designed cached aggregate.
- Enforce one editable star rating per eligible order item (or the final chosen identity policy).
- Enforce a defined reaction uniqueness/edit policy and rate limits.
- Publish aggregate-change events after commit.
- Public menu responses always return the latest persisted aggregate.
- Display an insufficient-sample state for items with too few ratings.
- Moderation can flag/hide content according to policy but must not let owners rewrite ratings.

## 11. Offline Payment Architecture

There is no online payment gateway in the MVP.

A staff member records a payment only after the restaurant has received the money. The backend checks permissions, validates the amount against the outstanding balance, stores method/amount/time/actor, and appends an audit event.

Payment status is separate from order status:
- Order: `NEW`, `ACCEPTED`, `PREPARING`, `READY`, `SERVED`, `CANCELLED`.
- Payment: `UNPAID`, `PARTIALLY_PAID` (if enabled), `PAID`.

A served order can remain unpaid. A paid order can still be preparing. Do not automatically equate service with payment.

## 12. 3D and Video Delivery
 
- **3D Models and Images**:
  - Store GLB/glTF models and menu photography outside PostgreSQL on media/object storage (e.g. Cloudinary/S3).
  - Keep provider asset IDs, URLs, asset type, file size, and upload metadata in `menu_item_assets`.
  - Lazy-load 3D models only when an item viewer opens.
  - Show static image fallbacks if WebGL or 3D model loading fails.
  - Use signed upload flows directly to media storage.
- **Preparation Videos**:
  - The platform does not upload or host raw video files.
  - Links to existing preparation videos from the restaurant's Instagram (Reels/posts) or YouTube (videos/Shorts) are stored in `menu_item_videos`.
  - The client embeds videos on-demand inside the dish detail modal.
  - No autoplay; third-party scripts/iframes are loaded only when the user requests to watch the video, preserving customer bandwidth and initial page speed.

## 13. Security and Tenant Isolation

- Verify authentication tokens server-side.
- Derive user identity from the verified token, not request fields.
- Check membership/role for every protected endpoint and WebSocket subscription.
- Scope all queries and mutations to the authorized restaurant.
- Never trust client totals or payment status.
- Use random, unguessable QR/order tokens where public references are required.
- Public order lookup returns minimal information.
- Apply rate limits to order, review, reaction, and upload endpoints.
- Use secure CORS allowlists and HTTPS/WSS.
- Store secrets in deployment secret stores.
- Log actor and changes for payments and sensitive status transitions.
- Test cross-tenant IDOR scenarios explicitly.

## 14. Scaling Strategy

### Initial stage: 5–20 restaurants
- One Next.js deployment.
- One FastAPI service instance initially, if load tests and operational risk permit.
- One managed PostgreSQL database.
- External media provider/CDN.
- One in-process WebSocket manager.
- Connection pooling and indexes.
- Health checks, logs, error monitoring, automated backups.

Known limitation: one backend instance is not highly available and deployments/restarts may disconnect WebSockets. The application must reconnect and reload current state.

### Later growth
Add components only in response to evidence:
- Multiple backend instances for capacity/availability.
- Shared WebSocket event distribution (Redis or managed messaging).
- Transactional outbox and worker for stronger event delivery.
- Separate background worker for video/model processing or notifications.
- Cache for public menu data if database/load measurements justify it.
- Read replicas or database scaling only when required.
- CDN and media transformations for high media bandwidth.

Avoid introducing microservices or Kubernetes for the initial target without a specific need.

## 15. Failure Handling

| Failure | Expected behavior |
|---|---|
| WebSocket disconnect | Show connection state, reconnect, reload authoritative data |
| Backend unavailable during submit | Do not show false success; allow safe retry with same idempotency key |
| Database write fails | Roll back; do not publish successful order event |
| Media/3D asset fails | Show fallback image and keep item/order usable |
| Customer browser refreshes | Recover order using safe public reference/session |
| Backend restarts | Clients reconnect; orders remain in database |
| Menu item becomes unavailable | Server rejects or asks customer to revise order |
| Duplicate submit/retry | Idempotency returns the existing result rather than creating a duplicate |
| Payment marked incorrectly | Authorized correction/void with audit history; no silent deletion |

## 16. Observability and Operations

Monitor:
- API latency and error rates.
- Order create success/failure.
- Time from order commit to dashboard update.
- WebSocket connection/reconnect counts.
- Database pool saturation and connection errors.
- Media delivery/upload failures.
- Review/reaction error rates.
- Payment correction events.
- CPU, memory, and storage/bandwidth usage.

Provide `/health` for process liveness and a readiness endpoint for dependencies. Do not reveal secrets or detailed database diagnostics publicly.

Configure backups, document restore steps, and test recovery before onboarding paying restaurants.

## 17. Key Architecture Decisions to Confirm

1. Authentication provider and how FastAPI verifies tokens.
2. Whether the first pilot requires written reviews in addition to stars/reactions.
3. Review/reaction eligibility and anonymous-customer token model.
4. Split-payment requirements.
5. Whether counter/takeaway orders are required.
6. Tax/service-charge configuration.
7. Media size and provider plan limits.
8. Availability target and acceptable recovery time for the pilot.
