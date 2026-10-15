# Product Requirements Document (PRD)
## Interactive 3D QR Ordering Platform for Cafes and Small Restaurants

**Document status:** Initial product baseline  
**Version:** 1.0  
**Date:** 14 October 2026  
**Initial operating target:** 5–20 restaurants  
**Product type:** Multi-tenant web platform

---

## 1. Executive Summary

The product is a multi-restaurant QR ordering and restaurant operations platform for cafes and small restaurants. Each table has a unique QR code. A customer scans the code with a phone camera and opens a mobile-friendly web menu without installing an app or creating an account for basic browsing and ordering.

The menu differentiates itself through interactive 3D food models, dish preparation videos, and item-level customer ratings and emoji reactions that update in real time. Customers can add menu items to a cart, submit an order, and follow its status.

The restaurant owner and authorized staff use a single responsive Restaurant interface to receive QR orders instantly, enter orders received verbally by waiters, manage order progress, edit menu items and media, manage tables and QR codes, review item feedback, and record offline payments as paid.

The platform will not process online payments in the initial MVP. Customers pay the restaurant directly using its accepted offline/direct methods; authorized restaurant staff record the payment in the platform.

## 2. Product Vision

Make ordering easier for diners and restaurant operations more organized, while helping restaurants present food more engagingly and learn from item-level feedback.

## 3. Goals

1. Allow customers to open a restaurant menu from a table QR code with no app installation.
2. Correctly associate orders with the restaurant and table.
3. Deliver orders to the restaurant interface in near real time.
4. Support both customer QR orders and staff-entered orders in one order system.
5. Provide a 3D viewer and preparation video for eligible menu items.
6. Display item-level star ratings and emoji reactions, including live updates.
7. Keep food preparation status separate from payment status.
8. Allow authorized staff to record offline payments.
9. Support 5–20 restaurants in the initial commercial rollout without requiring a microservices architecture.
10. Protect each restaurant's data from other restaurants.

## 4. Non-Goals for the Initial MVP

- Online payment processing or payment gateway integration.
- A separate native customer mobile application.
- Separate native waiter, kitchen, or administrator applications.
- Augmented reality placement of food on a physical table.
- AI-generated 3D models as a required runtime feature.
- Automated inventory purchasing or supplier management.
- Delivery-driver dispatch or third-party delivery marketplace integration.
- Loyalty programs, subscriptions/billing automation, or advanced CRM.
- Guaranteed fully offline ordering. The interface must make connectivity failures clear and recover safely.

## 5. Users and Roles

### 5.1 Customer
- Scans a table QR code.
- Browses menu items, photos, 3D models, preparation videos, prices, and feedback.
- Builds and submits an order.
- Tracks order status.
- Submits eligible item ratings, emoji reactions, and optional written reviews.

### 5.2 Restaurant Owner
- Manages restaurant profile, tables, QR codes, menu, prices, availability, media, orders, feedback, and payment records.
- Invites or manages staff where supported.
- Reviews sales/order summaries and audit history.

### 5.3 Restaurant Staff
- Has only the permissions assigned by the owner.
- Views and updates orders.
- Enters orders received in person.
- Updates preparation status.
- Records payment when granted permission.
- Must not access another restaurant's data.

Waiter and kitchen functions are views/workflows inside the Restaurant interface, not separate applications.

## 6. Main Interfaces

### 6.1 Customer interface
A mobile-first web experience with:
- Restaurant identity and table/session context.
- Menu categories and item cards.
- Item details with image, description, price, availability, allergens/ingredients where supplied, preparation time, 3D model, and preparation video.
- Star rating average, review count, reaction summary, and written reviews.
- Cart with quantities, options/add-ons, and special instructions.
- Order confirmation and order status.
- Feedback submission for eligible ordered items.

### 6.2 Restaurant interface
A responsive authenticated web experience with internal sections:
- Orders: live incoming orders, filters, details, source, table, totals, timestamps, status, and payment status.
- Order entry: staff can create an order for a selected table or counter/takeaway where enabled.
- Kitchen view: orders grouped by preparation status and time.
- Menu: categories, items, price, availability, variants/add-ons, images, 3D assets, preparation videos.
- Tables & QR codes: create/deactivate tables and generate/download QR codes.
- Feedback: ratings, distribution, reactions, written reviews, and moderation/report actions.
- Payments: record offline payment amount/method, mark paid, and inspect audit history.
- Settings/staff: restaurant profile, permissions, and operational settings.

These are sections within one Restaurant interface, not additional top-level applications.

## 7. Functional Requirements

Priority definitions: **P0 = required for initial MVP**, **P1 = important**, **P2 = later enhancement**.

### 7.1 Restaurant onboarding and isolation
- **FR-001 (P0):** The system shall support multiple independent restaurants.
- **FR-002 (P0):** Each restaurant shall have its own menu, tables, orders, media metadata, reviews, and payment records.
- **FR-003 (P0):** Every protected operation shall verify the authenticated user's membership and permissions for the target restaurant.
- **FR-004 (P1):** Owners shall be able to invite or manage staff accounts and assign roles.

### 7.2 QR and table identification
- **FR-010 (P0):** An authorized user shall be able to create a table and generate a QR code associated with that restaurant and table.
- **FR-011 (P0):** Scanning a QR code shall open the correct restaurant menu and resolve the intended table.
- **FR-012 (P0):** QR identifiers shall be non-sequential or otherwise difficult to guess; table identifiers in a URL alone shall not be treated as authorization.
- **FR-013 (P1):** Authorized staff shall be able to deactivate or replace a table QR identifier without changing unrelated tables.

### 7.3 Menu management
- **FR-020 (P0):** Staff with permission shall create, edit, publish, hide, and mark items unavailable.
- **FR-021 (P0):** Each item shall support name, description, price, category, availability, and optional image.
- **FR-022 (P1):** Items shall support variants, add-ons, and special instructions.
- **FR-023 (P0):** Menu changes shall be reflected on customer menus after refresh/revalidation and, where practical, through live events.
- **FR-024 (P0):** The server shall determine the authoritative price and availability during order submission.
- **FR-025 (P0):** Historical order-item prices shall not change when the current menu price changes.

### 7.4 3D models and preparation videos
- **FR-030 (P0):** An item may have an optional optimized GLB/glTF model.
- **FR-031 (P0):** Customers shall be able to rotate and zoom an available 3D model on supported mobile/desktop browsers.
- **FR-032 (P0):** Each item may have a preparation video linked from existing restaurant Instagram (Reels/posts) or YouTube (videos/Shorts) channels. Raw video file uploads are not supported in the system.
- **FR-033 (P0):** Customers shall be able to view and play preparation videos on demand via embedded players.
- **FR-034 (P0):** The menu shall show a usable image/fallback if a 3D model is unavailable or fails to load.
- **FR-035 (P0):** 3D models and external video embeds shall not be loaded on initial menu display; load media on demand.
- **FR-036 (P1):** Owners/staff shall receive clear URL validation feedback when adding or editing Instagram/YouTube video links.

### 7.5 Cart and order creation
- **FR-040 (P0):** Customers shall add/remove items and adjust quantities in a cart.
- **FR-041 (P0):** The cart shall show item totals and the final total using server-confirmed prices.
- **FR-042 (P0):** Customers shall be able to submit special instructions subject to validation.
- **FR-043 (P0):** The backend shall validate restaurant, table/session, item availability, quantity limits, options, and prices before saving an order.
- **FR-044 (P0):** An order and its order items shall be created atomically in a database transaction.
- **FR-045 (P0):** Order submission shall use idempotency or equivalent duplicate protection.
- **FR-046 (P0):** The order shall record its source as QR, WAITER, or COUNTER where applicable.
- **FR-047 (P0):** The customer shall receive a confirmation only after the order is durably saved.
- **FR-048 (P1):** A table may have multiple orders in one dining session; staff can view orders and outstanding balance separately or as a table summary.

### 7.6 Live orders and preparation
- **FR-050 (P0):** New orders shall appear on connected restaurant dashboards in near real time.
- **FR-051 (P0):** Staff shall update an order through configured statuses such as NEW, ACCEPTED, PREPARING, READY, SERVED, and CANCELLED.
- **FR-052 (P0):** The customer shall be able to see the latest order status.
- **FR-053 (P0):** The system shall store status history with timestamp and acting user where applicable.
- **FR-054 (P0):** After reconnecting, clients shall reload current authoritative state from the backend.
- **FR-055 (P0):** If live connectivity is lost, the interface shall show a connection warning and must not falsely claim that an unsaved order succeeded.
- **FR-056 (P1):** A kitchen-oriented view shall prioritize new and in-progress orders by age and status.

### 7.7 Waiter-entered orders
- **FR-060 (P0):** Authorized staff shall create an order for a selected table using the same menu and order records as QR orders.
- **FR-061 (P0):** Staff-entered orders shall be clearly labeled by source.
- **FR-062 (P0):** Staff shall be able to enter item quantities and special instructions.
- **FR-063 (P1):** The system may support counter/takeaway orders without a table.

### 7.8 Item ratings, emoji reactions, and reviews
- **FR-070 (P0):** Each menu item shall display an average star rating and number of ratings when data is available.
- **FR-071 (P0):** Eligible customers shall submit a one-to-five-star rating for an item.
- **FR-072 (P0):** A customer shall be allowed to edit their rating according to the configured policy; duplicate submissions shall not inflate the count.
- **FR-073 (P0):** Customers shall submit an emoji reaction for an item according to rate-limiting and eligibility rules.
- **FR-074 (P0):** Item rating/reaction aggregates shall update for connected menu clients in near real time.
- **FR-075 (P0):** New menu visitors shall load the latest persisted aggregates.
- **FR-076 (P1):** Customers may submit optional written reviews linked to eligible item/order records.
- **FR-077 (P0):** The UI shall avoid misleading ratings for insufficient sample sizes, for example showing “New item” or “Not enough ratings.”
- **FR-078 (P1):** Owners/staff may flag reviews for moderation; they shall not silently falsify or edit the customer's rating.
- **FR-079 (P0):** The backend shall enforce review eligibility, restaurant scoping, rate limits, and duplicate-prevention rules.
- **FR-080 (P0):** The product shall define whether emoji reactions are changeable and whether each diner/order may react once per item. Default proposal: one active reaction per eligible item/order, editable by the customer.

### 7.9 Offline payment records
- **FR-090 (P0):** The platform shall not collect or process online payments in the initial MVP.
- **FR-091 (P0):** Authorized staff shall record payment received directly by the restaurant.
- **FR-092 (P0):** Payment status shall be independent of food order status.
- **FR-093 (P0):** Payment records shall include amount, method, timestamp, and the staff user who recorded the payment.
- **FR-094 (P0):** Supported methods may include CASH, UPI_DIRECT, CARD_TERMINAL, and OTHER; the restaurant can configure labels.
- **FR-095 (P0):** The system shall support UNPAID and PAID; PARTIALLY_PAID may be enabled if split payments are supported.
- **FR-096 (P0):** The server shall prevent marking more than the outstanding balance as paid unless an explicit overpayment workflow exists.
- **FR-097 (P0):** Payment changes shall be auditable. A served order shall not automatically become paid.
- **FR-098 (P1):** Staff may view outstanding balances by order and table session.

### 7.10 Operations and reliability
- **FR-100 (P0):** The backend shall expose a health endpoint for hosting checks.
- **FR-101 (P0):** Production schema changes shall use versioned migrations.
- **FR-102 (P0):** Secrets shall be held in hosting secret stores/environment configuration, not committed to source control.
- **FR-103 (P0):** The system shall log actionable errors without logging passwords, secrets, or unnecessary personal data.
- **FR-104 (P0):** Database backup and restoration procedures shall be documented and tested before broad rollout.
- **FR-105 (P0):** The system shall support error monitoring and basic usage/latency metrics.

## 8. Business Rules

1. A restaurant is the tenant boundary for menus, tables, orders, assets, reviews, and payments.
2. Customer-facing menu access does not require account creation for the MVP.
3. The backend, not the browser, calculates authoritative item prices and totals.
4. Order items preserve a snapshot of item name, selected options, unit price, quantity, and relevant tax/charge values at order time.
5. Order status and payment status are independent.
6. Payment is recorded only after the restaurant confirms that it received funds.
7. A rating/reaction must be linked to a valid eligible item and must be rate-limited.
8. Real-time events are notifications; persisted database state is authoritative.
9. A failed live connection must not cause the UI to fabricate success.
10. QR identifiers must not provide access to protected restaurant management actions.

## 9. Non-Functional Requirements

### Performance
- Initial target: common menu/API requests should typically respond within 500 ms at the application layer under the agreed pilot load, excluding media download and external provider latency.
- Order submission should normally complete within 2 seconds under the agreed pilot load.
- Connected order/rating updates should generally be delivered within 2 seconds under normal operating conditions.
- Large models and videos must be lazy-loaded and optimized.
- These are initial targets to validate through measurement, not guarantees.

### Availability and recovery
- Production hosting must not rely on a frequently sleeping service during restaurant operating hours.
- WebSocket clients must reconnect and reload authoritative state.
- Automated backups and a tested restore process are required.
- The first deployment may use one backend instance; this is not high availability and must be documented as a known limitation.

### Security
- HTTPS/WSS only in production.
- Server-side authentication and authorization.
- Tenant scoping on every protected read/write.
- Input validation, request-size limits, rate limiting, and upload restrictions.
- Secure secret management.
- Audit trails for payment and important status changes.
- Dependency updates and vulnerability review.

### Accessibility and usability
- Mobile-first customer UI.
- Keyboard-accessible staff UI and visible focus states.
- Clear loading, empty, error, offline, and success states.
- Food content should have text alternatives and accessible controls.

### Compatibility
- Current major versions of Chrome on Android and Safari on iOS should be tested, plus common desktop browsers.
- 3D viewer must degrade gracefully on unsupported/low-memory devices.

## 10. Analytics and Success Metrics

Initial operational metrics:
- Order submission success rate.
- Time from order saved to dashboard visible.
- Duplicate order rate.
- WebSocket reconnect rate.
- API error rate and latency.
- Media loading failures.
- Review submission failures.
- Payment record correction/audit events.

Product success metrics:
- Number of restaurants onboarded and active.
- Orders per restaurant/day.
- QR-menu-to-order conversion.
- Share of menu items with 3D models/videos.
- Rating/reaction participation rate.
- Restaurant staff adoption and support incidents.

## 11. Acceptance Criteria for MVP

The MVP is ready for a pilot when:
1. An owner can configure a restaurant and create tables with QR codes.
2. Scanning a QR opens the correct restaurant menu and table context.
3. A customer can submit an order; the order is stored once and appears on the restaurant screen.
4. Authorized staff can enter a verbal order into the same system.
5. Staff can update order status and the customer can see the latest state.
6. Staff can record an offline payment with an audit trail.
7. An owner can manage menu items and upload item media.
8. A customer can view an available 3D model and preparation video, with fallbacks.
9. Eligible item ratings/reactions persist and update connected clients.
10. A reconnecting client retrieves current state without relying on missed events.
11. Automated backup and restoration have been tested.
12. Cross-restaurant authorization tests show no data leakage.

## 12. Open Decisions to Resolve During Design

- Final brand name and domain.
- Final authentication provider and exact token verification approach.
- Whether written reviews are included in the first pilot or after star ratings/reactions.
- Exact rating eligibility window (recommended: after an item is served/completed).
- Whether payment splitting is required at launch.
- Whether takeaway/counter orders are needed for the first pilot.
- Maximum media upload size and initial media budget.
- Tax/service-charge configuration required by pilot restaurants.
- Data retention and customer privacy policy.
