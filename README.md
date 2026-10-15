# Interactive 3D QR Ordering Platform

Multi-tenant web platform for cafes and small restaurants featuring interactive 3D dish models, Instagram & YouTube preparation video embeds, real-time kitchen order synchronization, and offline payment audit trails.

## Monorepo Architecture

```text
Restaurant Project/
├── apps/
│   └── web/                 # Next.js (TypeScript, Tailwind CSS, Lucide)
├── services/
│   └── api/                 # FastAPI (Python 3.11+, SQLAlchemy 2.x async, Alembic)
├── docs/
│   ├── PRD.md               # Product Requirements Document
│   ├── TRD.md               # Technical Requirements Document
│   ├── architecture.md      # System Architecture
│   └── phase.md             # 8-Phase Implementation Plan
├── docker-compose.yml       # Local PostgreSQL 16 & Redis
├── .env.example             # Monorepo environment variable template
├── .gitignore               # Root git ignore rules
└── README.md
```

## Quick Start

### 1. Database Setup
PostgreSQL 17 is running locally (or via `docker compose up -d`). Database name: `restaurant_db`.

### 2. Backend (FastAPI)
```bash
cd services/api
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
```
- API Docs: `http://localhost:8000/api/v1/docs`
- Health check: `http://localhost:8000/health`
- DB Readiness: `http://localhost:8000/ready`
- Run backend tests:
  ```bash
  cd services/api && ./.venv/bin/pytest -v
  ```

### 3. Frontend (Next.js)
```bash
cd apps/web
npm run dev
```
- Web Application: `http://localhost:3000`

---

## Implementation Progress

See **[phase.md](file:///Users/ashusingh/Desktop/Restaurant%20Project/phase.md)** for detailed milestone tracking across all 8 phases.
- [x] **Phase 1: Foundation & Monorepo Setup** (Complete)
- [ ] **Phase 2: Multi-Tenancy, Auth & Table QR System** (Next)
