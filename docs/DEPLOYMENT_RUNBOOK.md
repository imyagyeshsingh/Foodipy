# Restaurant Project: Production Deployment & Operations Runbook

## 1. Architecture Overview
- **Web Application**: Next.js 16 (React 19, TypeScript, Vanilla CSS/Tailwind) deployed on Vercel.
- **Backend API**: FastAPI (Python 3.11+, SQLAlchemy 2.0 Async, Pydantic v2) deployed on Render / Docker.
- **Database**: PostgreSQL 17 (or Managed Neon PostgreSQL with PgBouncer connection pooling).
- **WebSockets**: Real-time bidirectional kitchen-table synchronization.

---

## 2. Managed Database & Connection Pooling (Neon / PgBouncer)
For serverless architectures and high concurrency under production restaurant rush hours:
- Use **Neon PostgreSQL** with the pooled connection string:
  ```env
  DATABASE_URL=postgresql+asyncpg://user:password@ep-restaurant-pooler.region.neon.tech/restaurant_db?ssl=require
  ```
- **PgBouncer Pooling Rules**:
  - Set transaction pooling mode for API endpoints.
  - Recommended `pool_size`: 20 to 50 connections with `max_overflow=10`.
  - For Alembic migrations, use the **Direct** (non-pooled) connection string to support transactional DDL.

---

## 3. Database Migration Pipeline
Execute migrations automatically during the CI/CD deployment step before traffic switches:
```bash
cd services/api
alembic upgrade head
```
Rollback command if necessary:
```bash
alembic downgrade -1
```

### Production Database Cleanup & Demo Seeding Utilities
- **Wipe All Dummy / Test Data** (Leaves schema and migrations intact at 0 rows):
  ```bash
  python -m app.scripts.reset_db
  ```
- **Seed Flagship Demo Restaurant** (For staging or showroom environments):
  ```bash
  python -m app.scripts.seed_demo_menu
  ```

---

## 4. Health Checks & Observability
Host orchestrators should poll the unauthenticated health check endpoints:
- **Liveness Probe**: `GET /health` -> `{"status":"ok","timestamp":"..."}`
- **Readiness Probe**: `GET /ready` -> Validates active database connectivity with `SELECT 1`. Returns `200 OK` or `503 Service Unavailable`.

---

## 5. Security & Multi-Tenant Isolation Checklist
- [x] All restaurant staff endpoints enforce `X-User-ID` and verified `X-Restaurant-ID`.
- [x] Cross-tenant queries are blocked at the ORM select level with `where(Order.restaurant_id == tenant.restaurant_id)`.
- [x] Unserved orders cannot submit ratings or reactions.
- [x] Repeated emoji clicks update choice without vote inflation.
- [x] Payments enforce row locking (`with_for_update`) to prevent double-charging or overpayments.
- [x] Every payment action appends an immutable entry in `payment_audit_events`.

---

## 6. Disaster Recovery & Automated Backups
1. **Daily Snapshots**: Automated daily PostgreSQL snapshots retained for 30 days.
2. **Point-In-Time Recovery (PITR)**: Enabled on Neon / Render PostgreSQL for up to 7 days.
3. **Manual Backup Dump**:
   ```bash
   pg_dump -h <host> -U <user> -d restaurant_db -F c -b -v -f restaurant_db_backup.dump
   ```
4. **Restore Command**:
   ```bash
   pg_restore -h <host> -U <user> -d restaurant_db -v -c restaurant_db_backup.dump
   ```
