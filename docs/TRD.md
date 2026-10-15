# Technical Requirements Document (TRD)
## Interactive 3D QR Ordering Platform

**Version:** 1.0  
**Date:** 14 October 2026  
**Status:** Initial technical baseline

---

## 1. Purpose

This document defines the technical requirements and implementation constraints for the multi-restaurant QR ordering platform. It complements `PRD.md` and `architecture.md`.

## 2. Proposed Technology Stack

| Layer | Proposed technology | Notes |
|---|---|---|
| Web frontend | Next.js, React, TypeScript | One app with customer and restaurant experiences |
| Styling | Tailwind CSS | Responsive UI |
| 3D rendering | Three.js / React Three Fiber | GLB/glTF model viewer |
| API backend | FastAPI, Python | REST APIs and WebSockets |
| Data validation | Pydantic v2 | Request/response schemas |
| ORM | SQLAlchemy 2.x | Database access |
| Database | Managed PostgreSQL | Durable application records |
| Migrations | Alembic | Versioned schema changes |
| Real-time | FastAPI WebSockets | Live orders, status, ratings/reactions |
| Media | Cloudinary or compatible object storage/CDN | Images, videos, 3D assets |
| Authentication | Clerk or equivalent | Must be finalized before implementation |
| Frontend hosting | Vercel or equivalent | Next.js deployment |
| Backend hosting | Render or equivalent | Persistent service with WebSocket support |
| Database hosting | Neon or equivalent managed PostgreSQL | Verify backup, connection, and recovery options |
| Testing | pytest, FastAPI TestClient, frontend test tooling | Unit, integration, browser, and load tests |
| Observability | Hosting logs + error/metrics service | Avoid secrets/PII in logs |

Provider choice is a recommendation, not a dependency of the application. Use standard interfaces and environment configuration to reduce vendor lock-in.

## 3. Repository and Project Structure

Proposed monorepo:

```text
restaurant-platform/
├── apps/
│   └── web/
│       ├── app/
│       │   ├── (customer)/
│       │   ├── (restaurant)/
│       │   └── api/                 # only if a frontend proxy/BFF is needed
│       ├── components/
│       │   ├── menu/
│       │   ├── food-3d/
│       │   ├── cart/
│       │   ├── orders/
│       │   └── restaurant/
│       ├── lib/
│       ├── hooks/
│       └── tests/
├── services/
│   └── api/
│       ├── app/
│       │   ├── main.py
│       │   ├── core/                # settings, security, logging
│       │   ├── db/                  # engine, session, base
│       │   ├── models/
│       │   ├── schemas/
│       │   ├── repositories/
│       │   ├── services/
│       │   ├── api/v1/
│       │   ├── websocket/
│       │   └── workers/             # only if later required
│       ├── alembic/
│       ├── tests/
│       ├── pyproject.toml
│       └── Dockerfile
├── docs/
│   ├── PRD.md
│   ├── TRD.md
│   └── architecture.md
├── .env.example
├── .gitignore
└── README.md
```

Keep business rules in backend services rather than duplicating them in API route handlers or relying on frontend validation.

## 4. Application Boundaries

### Frontend
- Customer routes: public restaurant menu, item detail, cart, order confirmation/status, feedback.
- Restaurant routes: authenticated dashboard, orders, manual order entry, menu management, table/QR management, reviews, payments, settings.
- Do not trust client-supplied price totals, restaurant membership, payment state, or order status transitions.
- Load 3D models and videos only when needed.
- Use accessible, touch-friendly controls and clear error states.

### Backend
- Authentication/token verification.
- Tenant and permission enforcement.
- Menu/table lookup and QR context validation.
- Order pricing, transaction handling, and idempotency.
- Order status transition validation.
- Feedback eligibility, rate limits, aggregation, and moderation flags.
- Manual payment recording and audit history.
- Media upload authorization or signed upload flow.
- WebSocket connection authorization and event fan-out.
- Structured logging, health checks, and metrics.

### Database
- PostgreSQL is the source of truth.
- Use SQLAlchemy 2.x and Alembic.
- Use transaction boundaries for order creation, payment updates, and review writes.
- Use foreign keys, constraints, and indexes to enforce integrity.
- Use tenant-aware query patterns; consider PostgreSQL Row-Level Security as an additional defense after careful implementation/testing.

## 5. Data Model Requirements

The exact schema will be refined during implementation. Suggested core entities:

### restaurants
- `id` UUID primary key
- `name`, `slug`, `status`
- contact/business settings as needed
- timestamps

### users / restaurant_members
- user identity mapping to auth provider
- `restaurant_id`, `user_id`, role, status
- unique membership constraint

### restaurant_tables
- `id` UUID
- `restaurant_id`
- display table number/name
- random public QR token/slug
- active status
- unique constraint on restaurant + display name
- index on QR token

### table_sessions
- `id` UUID
- `restaurant_id`, `table_id`
- session token/hash as appropriate
- opened/closed timestamps and status
- avoid treating a table number alone as an authorization secret

### menu_categories
- `id`, `restaurant_id`, name, display order, active state

### menu_items
- `id`, `restaurant_id`, `category_id`
- name, description, price in integer minor units (e.g. paise), currency
- availability, preparation estimate, dietary/allergen fields if supplied
- rating aggregate cache fields may be used but must be kept consistent
- timestamps

### menu_item_assets
- `id`, `restaurant_id`, `menu_item_id`
- asset type: IMAGE, MODEL_3D (uploaded to CDN / object storage)
- provider, asset key/URL, MIME type, size, status, metadata
- upload ownership and timestamps

### menu_item_videos
- `id`, `restaurant_id`, `menu_item_id`
- platform: INSTAGRAM_REEL, YOUTUBE_VIDEO, YOUTUBE_SHORTS
- source_url, embed_id/code, is_active
- no video file storage required; directly embeds restaurant's existing social content

### item_variants / item_addons
- variant/add-on definitions and prices in minor units
- validate choices against current restaurant menu at order time

### orders
- `id` UUID
- `restaurant_id`, nullable `table_id` for permitted counter orders
- table/session association where applicable
- order number/display code
- source: QR, WAITER, COUNTER
- status: NEW, ACCEPTED, PREPARING, READY, SERVED, CANCELLED
- payment status maintained separately
- currency and subtotal/tax/fees/total in minor units
- idempotency key or request identifier scoped appropriately
- created/updated timestamps and actor fields

### order_items
- `id`, `order_id`, `menu_item_id` (nullable only if deletion policy requires)
- item name/description snapshot
- quantity, unit price snapshot, selected options snapshot
- line totals in minor units
- special instructions
- preserve historical values even if menu changes

### order_status_history
- order ID, prior/new status, actor, timestamp, optional reason

### item_reviews
- `id`, `restaurant_id`, `menu_item_id`, `order_item_id` or eligible purchase reference
- rating integer 1–5
- optional written review
- moderation state, created/updated timestamps
- unique constraint enforcing one rating per eligible order item/customer/session according to chosen identity policy

### item_reactions
- `id`, `restaurant_id`, `menu_item_id`, eligible order/purchase reference
- reaction enum (e.g. LOVE, TASTY, LIKE, AVERAGE, DISLIKE)
- created/updated timestamps
- uniqueness and rate limits per eligibility policy

### payments
- `id`, `restaurant_id`, `order_id`
- amount in minor units, method, status, recorded_by, paid_at
- external reference/note only if necessary
- immutable audit history for corrections/voids

### payment_audit_events
- actor, order/payment ID, action, before/after values, timestamp, reason

Use integer minor units for monetary values; do not use binary floating point for currency.

## 6. API Requirements

Prefix REST endpoints with `/api/v1`. Exact request/response schemas will be defined in implementation.

### Public/customer endpoints
- `GET /api/v1/public/restaurants/{slug}/menu`
- `GET /api/v1/public/tables/{qr_token}/context`
- `GET /api/v1/public/menu-items/{item_id}`
- `POST /api/v1/public/orders`
- `GET /api/v1/public/orders/{public_order_token}`
- `POST /api/v1/public/orders/{order_id}/reviews`
- `PUT /api/v1/public/reviews/{review_id}` where editing is allowed
- `POST /api/v1/public/menu-items/{item_id}/reactions`
- `PUT /api/v1/public/reactions/{reaction_id}` where editing is allowed

Public endpoints must validate table/session context and eligibility; IDs alone must not expose private information. Prefer unguessable public order tokens and return only the minimum order information required.

### Authenticated restaurant endpoints
- `GET /api/v1/restaurant/me`
- `GET /api/v1/restaurant/orders`
- `POST /api/v1/restaurant/orders` (waiter/counter order)
- `GET /api/v1/restaurant/orders/{order_id}`
- `PATCH /api/v1/restaurant/orders/{order_id}/status`
- `POST /api/v1/restaurant/orders/{order_id}/payments`
- `GET /api/v1/restaurant/menu`
- `POST /api/v1/restaurant/menu-items`
- `PATCH /api/v1/restaurant/menu-items/{item_id}`
- `POST /api/v1/restaurant/menu-items/{item_id}/assets`
- `GET /api/v1/restaurant/tables`
- `POST /api/v1/restaurant/tables`
- `PATCH /api/v1/restaurant/tables/{table_id}`
- `GET /api/v1/restaurant/reviews`
- `POST /api/v1/restaurant/reviews/{review_id}/flag`
- `GET /api/v1/restaurant/summary`

Every authenticated endpoint must derive/verify restaurant scope from the authenticated principal and permissions. Do not accept a browser-supplied `restaurant_id` as proof of access.

### System endpoints
- `GET /health` — process health
- `GET /ready` or `/db-health` — dependency readiness, with no sensitive output
- `GET /api/v1/version` — optional build/version metadata

Health endpoints must not expose credentials or database connection strings.

## 7. Real-Time Event Requirements

Use WebSockets for live events. Initial event types:

- `ORDER_CREATED`
- `ORDER_STATUS_UPDATED`
- `PAYMENT_STATUS_UPDATED`
- `MENU_ITEM_UPDATED`
- `ITEM_RATING_AGGREGATE_UPDATED`
- `ITEM_REACTION_AGGREGATE_UPDATED`

Events should contain minimal payloads, event IDs or sequence/version information where useful, tenant context, entity IDs, and timestamps. Avoid broadcasting customer personal data.

### Delivery model
1. Commit the database transaction.
2. Publish/broadcast the event only after successful commit.
3. On reconnect, client fetches authoritative state through REST.
4. UI handles duplicate or out-of-order events idempotently.
5. For a single backend instance, an in-process connection manager may be sufficient initially.
6. Before scaling to multiple backend instances, implement shared event distribution (e.g. Redis Pub/Sub or managed messaging). In-process broadcast alone is not cross-instance.

For stronger delivery guarantees, use a transactional outbox table and a worker to publish committed events. This can be added before commercial launch if event loss risk is unacceptable; do not claim a WebSocket send is durable delivery.

## 8. Order Processing Requirements

- Validate all line items, variants, availability, quantities, and current prices on the server.
- Use an idempotency key to protect retryable order creation.
- Use a transaction to insert order and all order items.
- Store item name, selected options, and unit price snapshots.
- Return an order confirmation only after commit.
- Broadcast order-created event after commit.
- Keep a REST endpoint for current orders so a disconnected dashboard can recover.
- Enforce legal status transitions and role permissions.
- Avoid changing a cancelled order back to active without an explicit supported workflow.

## 9. Rating and Reaction Requirements

- Ratings are integers from 1 to 5.
- Aggregate average/count from eligible persisted reviews; cache aggregates only if consistency is maintained.
- Decide identity/eligibility model before schema finalization: proposed baseline is a per-order-item eligibility token or equivalent that allows one editable review per eligible item after service.
- Use server-side rate limits and uniqueness constraints.
- Reaction choices are a fixed server-validated enum.
- Prevent repeated clicks from inflating counts; use an upsert/edit policy.
- Publish aggregate updates after commit.
- Do not expose reviewer identity unnecessarily.
- Treat owner moderation as flag/hide workflow, not editing customer ratings.

## 10. Offline Payment Requirements

- No payment gateway, card handling, or online checkout in MVP.
- Payment is recorded by authorized staff after money is received directly by the restaurant.
- Use integer minor units and validate amount against outstanding balance.
- Maintain separate order status and payment status.
- Record actor, method, amount, and timestamp.
- Use append-only audit events for corrections/voids; avoid silently overwriting historical payment actions.
- Define refund/void policy before enabling these workflows.

## 11. Media & Social Video Requirements

- **Images & 3D Models (Uploaded)**:
  - Accept only allowed MIME types/extensions (`.glb`, `.gltf`, standard web image formats) and enforce size limits.
  - Direct signed uploads to the media provider (e.g. Cloudinary/S3) to avoid routing large binary files through the API.
  - Store provider asset identifiers and metadata in `menu_item_assets`.
  - Lazy-load 3D assets with loading indicators and graceful image fallbacks.
- **Preparation Videos (Social Embeds)**:
  - No raw video file uploads or hosting in the application; the system embeds existing videos published on the restaurant's Instagram pages (Reels/posts) or YouTube channel (videos/Shorts).
  - Backend validates source URLs and extracts embed IDs.
  - Frontend renders responsive, on-demand embedded players without autoplay or unnecessary third-party script loading until user interaction.

## 12. Security Requirements

- Verify authentication tokens on the backend, not only in the frontend.
- Keep server secrets out of browser bundles and source control.
- Enforce tenant scope and role permission in every protected operation.
- Use parameterized ORM queries and validate request payloads.
- Apply request limits, rate limiting, and upload restrictions.
- Use secure CORS allowlists for production domains.
- Use HTTPS/WSS.
- Protect public order status with unguessable tokens and minimal data.
- Do not trust client-provided totals, payment status, staff identity, or status transitions.
- Audit payment and sensitive state changes.
- Do not log auth tokens, secrets, or unnecessary personal data.
- Add CSRF protections if cookie-based authentication/session endpoints require them.

## 13. Deployment Requirements

### Environments
- Local development.
- Test/staging.
- Production.

Do not share production secrets or database credentials with local/test environments.

### Configuration
- `DATABASE_URL`
- authentication provider settings and public key/JWKS configuration as required
- allowed frontend origins
- media provider credentials or upload signing configuration
- environment name and log level
- optional Sentry/monitoring DSN
- application public URLs

Use provider secret stores. `.env.example` must contain placeholders only.

### Database
- Managed PostgreSQL with production-appropriate backups and restore options.
- Connection pooling and conservative pool sizes.
- Alembic migrations run as a controlled release step.
- Do not use `Base.metadata.create_all()` as the production migration strategy.
- Test backup restoration before the pilot.

### Backend
- Always-available service appropriate for operating hours.
- WebSocket support and documented idle/connection limits.
- Process restart and health checks.
- Graceful handling of database/network failure.
- Logs and resource metrics.

### Frontend
- Production build and type/lint/test checks.
- Environment-specific API URL.
- Correct cache/revalidation strategy for menus and public assets.
- No secret variables exposed to client-side code.

### Domain
- Branded domain and TLS.
- Stable QR destinations; QR codes should not encode transient deployment URLs.
- Redirect/canonical URL strategy decided before printing QR codes.

## 14. Testing Requirements

### Unit tests
- Price calculation and option validation.
- Order status transition rules.
- Payment balance calculation.
- Rating aggregates and reaction policy.
- Tenant/role authorization helpers.

### Integration tests
- Order + order-item atomic creation.
- Idempotent duplicate submission.
- Menu availability/price changes.
- Payment recording and audit history.
- Rating/reaction uniqueness and aggregation.
- WebSocket event after transaction commit.
- Reconnect state recovery.
- Cross-restaurant access denial.

### End-to-end tests
- Scan/open QR, browse menu, add to cart, place order.
- Restaurant receives order and changes status.
- Customer sees status update.
- Waiter enters an order.
- Staff records offline payment.
- Owner updates menu media.
- Customer submits rating/reaction.
- Customer/restaurant interface works on mobile widths.

### Operational tests
- Load test expected pilot workload.
- Restart backend while clients are connected.
- Simulate WebSocket/network disconnect.
- Simulate database unavailability.
- Restore a database backup in a test environment.
- Test media upload rejection and oversized assets.

## 15. Initial Capacity and Sizing

Target the first 5–20 restaurants, but size using measured workload rather than restaurant count alone. Validate a test profile that includes simultaneous menu browsing, order submissions, WebSocket connections, and media traffic.

Begin with one backend instance if performance and operational risk are acceptable. Document that it is not highly available. Add multiple instances and shared event distribution only when needed by load or availability requirements.

## 16. Definition of Technical Readiness

The application is technically ready for a pilot when:
- All core flows have passing tests.
- Production secrets are configured securely.
- Database migrations run reproducibly.
- Tenant isolation tests pass.
- Order idempotency and transaction tests pass.
- WebSocket reconnection and REST state recovery work.
- Monitoring, backup, and restoration are tested.
- Mobile menu and 3D fallbacks have been validated.
