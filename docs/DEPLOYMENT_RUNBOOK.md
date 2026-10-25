# Foodipy: Production Deployment & Operations Runbook

## 1. Architecture Overview
- **Web Application**: Next.js 16 (React 19, TypeScript, Vanilla CSS/Tailwind) -> Deployed on Vercel or VPS.
- **Backend API**: FastAPI (Python 3.11+, SQLAlchemy 2.0 Async, Pydantic v2) -> Deployed on Render / Railway / VPS Docker.
- **Database**: Managed Neon PostgreSQL with AWS connection pooling.
- **WebSockets**: Real-time bidirectional kitchen & customer order stream (`/ws/restaurant/{id}` and `/ws/menu/{id}`).

---

## 2. Deploying Web Application on Vercel

### Step 1: Import GitHub Repository
1. Log in to [vercel.com](https://vercel.com) and click **"Add New..."** -> **"Project"**.
2. Select your repository: `https://github.com/imyagyeshsingh/Foodipy`.

### Step 2: Configure Project Settings
- **Framework Preset**: Next.js
- **Root Directory**: Click **Edit** and set it to:
  ```text
  apps/web
  ```
- **Build Command**: `npm run build` (default)
- **Output Directory**: `.next` (default)
- **Install Command**: `npm install` (default)

### Step 3: Add Environment Variables
In the **Environment Variables** section on Vercel, add:
| Key | Example Value | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `https://your-api.onrender.com` | Base URL of your deployed FastAPI backend |
| `NEXT_PUBLIC_WS_URL` | `wss://your-api.onrender.com` | WebSocket URL of your backend (use `wss://` for HTTPS) |

Click **Deploy**. Vercel will build and assign you a live production URL (e.g., `https://foodipy-web.vercel.app`).

---

## 3. Deploying FastAPI Backend on Render (Free Tier)

### Step 1: Create Web Service
1. Log in to [render.com](https://render.com) and click **"New +"** -> **"Web Service"**.
2. Connect your GitHub repository `imyagyeshsingh/Foodipy`.

### Step 2: Configure Build & Start
- **Runtime**: Python 3
- **Root Directory**: `.` (leave as root)
- **Build Command**:
  ```bash
  pip install -r services/api/requirements.txt && cd services/api && alembic upgrade head
  ```
- **Start Command**:
  ```bash
  PYTHONPATH=. uvicorn services.api.app.main:app --host 0.0.0.0 --port $PORT
  ```

### Step 3: Set Environment Variables on Render
| Variable | Value |
| :--- | :--- |
| `ENVIRONMENT` | `production` |
| `DATABASE_URL` | `postgresql+asyncpg://neondb_owner:npg_COzvhWVk2I9t@ep-still-flower-b5ojvny0-pooler.c-7.us-east-2.aws.neon.tech/neondb` |
| `SECRET_KEY` | *(generate a 32+ character random secret)* |
| `SUPER_ADMIN_KEY` | `FOODIPY_SUPER_ADMIN_2026` |
| `ALLOWED_ORIGINS` | `https://your-frontend.vercel.app,http://localhost:3000` |

---

## 4. Switching to VPS (Hostinger VPS / Ubuntu / Docker)

When switching from Vercel to your own VPS:

### Step 1: Install Docker on VPS
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-plugin git nginx certbot python3-certbot-nginx
sudo systemctl enable --now docker
```

### Step 2: Clone Repository & Create `.env`
```bash
git clone https://github.com/imyagyeshsingh/Foodipy.git /var/www/foodipy
cd /var/www/foodipy
cp services/api/.env.example .env
```
Edit `.env` with your Neon `DATABASE_URL` and domain names:
```env
ENVIRONMENT=production
LOG_LEVEL=INFO
DATABASE_URL=postgresql+asyncpg://neondb_owner:npg_COzvhWVk2I9t@ep-still-flower-b5ojvny0-pooler.c-7.us-east-2.aws.neon.tech/neondb
SECRET_KEY=generate_production_secret_key_32_chars
ALLOWED_ORIGINS=https://foodipy.yourdomain.com
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
NEXT_PUBLIC_WS_URL=wss://api.yourdomain.com
```

### Step 3: Launch Containers
```bash
docker compose -f docker-compose.prod.yml up -d --build
```
Verify running containers:
```bash
docker ps
# foodipy_api on 8000
# foodipy_web on 3000
```

### Step 4: Configure Nginx with SSL & WebSocket Reverse Proxy
Create `/etc/nginx/sites-available/foodipy`:
```nginx
# Frontend Web
server {
    server_name foodipy.yourdomain.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# Backend API & WebSockets
server {
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }
}
```
Enable site and obtain Free SSL certificates:
```bash
sudo ln -s /etc/nginx/sites-available/foodipy /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d foodipy.yourdomain.com -d api.yourdomain.com
```

---

## 5. Super-Admin Operations CLI

To onboard a new cafe into the system:
```bash
# From workspace or VPS root:
./services/api/.venv/bin/python3 services/api/scripts/onboard_cafe.py "Royal Velvet Cafe" "royal-velvet" --pin "1234"
```

To seed 3D models and culinary videos:
```bash
PYTHONPATH=. ./services/api/.venv/bin/python3 services/api/app/scripts/seed_demo_menu.py
```
