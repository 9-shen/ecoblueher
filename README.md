# ecoblueher

Full-stack **EcoBlueHer E-Commerce Platform** built with **Next.js 15 (App Router)** frontend + **NestJS 11 + PostgreSQL 16 (Prisma 6) + Redis 7** backend. Includes Storefront, Customer Portal, B2B Wholesale, Affiliate Program, Multi-Tier Referral (MLM) Network, 2nd+ Order Loyalty Cashback, Combined Shop with Wallet Waterfall, Independent Per-Program Payouts, and Admin Back Office with CMS & Dashboard Theme Studio.

---

## Architecture & Dockerfiles

| Service | Stack | Port | Dockerfile | Healthcheck |
|---|---|---|---|---|
| **Frontend (`web`)** | Next.js 15, React 19, Tailwind CSS v4 | `3000` | `./Dockerfile` | `GET /api/health` |
| **Backend (`api`)** | NestJS 11, Prisma 6, Swagger (`/api/docs`) | `4000` | `./backend/Dockerfile` | `GET /api/health` |
| **Database** | PostgreSQL 16 (Local Docker or Self-Hosted Supabase) | `5432` | `postgres:16-alpine` / Supabase | `pg_isready` |
| **Cache** | Redis 7 | `6379` | `redis:7-alpine` | `redis-cli ping` |

### Key Dockerfile Highlights
- **Frontend (`./Dockerfile`)**: Multi-stage `node:22-alpine` standalone Next.js build, `NODE_OPTIONS="--max-old-space-size=2048"` (prevents OOM on smaller Contabo VPS tiers), non-root `nextjs` user, built-in Coolify `HEALTHCHECK`.
- **Backend (`./backend/Dockerfile`)**: Multi-stage `node:22-alpine` NestJS + Prisma build (`openssl` + `libc6-compat`, `CHECKPOINT_DISABLE=1`), non-root `nestjs` user, automatically runs `npx prisma migrate deploy && node dist/main.js` on boot, built-in Coolify `HEALTHCHECK`.

---

## Part 1 — Local Deployment (Docker Desktop)

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) running
- Git

### 1. Clone the Repository
```bash
git clone https://github.com/9-shen/ecoblueher.git
cd ecoblueher
```

### 2. Start the Full Stack (`web`, `api`, `postgres`, `redis`)
```bash
docker compose up -d --build
```

### 3. Seed Super Admin & Storefront Catalog
```bash
# Seed Store Settings, Payment Gateways, MLM Tiers & Super Admin
docker compose exec api npm run prisma:seed

# Seed 10 Nested Categories, 11 Simple & Variable Products (38 SKU variations), CMS & Coupon
docker compose exec api npx tsx prisma/seed-catalog.ts
```

### 4. Access Locally
- **Storefront**: http://localhost:3000
- **Admin Back Office**: http://localhost:3000/admin
- **Dev Space (24-Table Schema & ERD)**: http://localhost:3000/admin/dev-space
- **NestJS API Health**: http://localhost:4000/api/health
- **Swagger OpenAPI Docs**: http://localhost:4000/api/docs

**Default Dev Super Admin** (change immediately in production):
- Email: `webmaster@9-shen.com`
- Password: `1234567890`

### 5. Useful Local Commands
```bash
# View container status & health
docker compose ps

# Follow logs
docker compose logs -f api web

# Rebuild after code changes
docker compose up -d --build api web

# Reset local database cleanly and re-seed
docker compose exec api npx prisma migrate reset --force
docker compose exec api npx tsx prisma/seed-catalog.ts

# Run backend Jest unit tests (22 tests)
cd backend && npm test

# Stop all containers
docker compose down
```

---

## Part 2 — Production Deployment on Contabo VPS with Coolify & Self-Hosted Supabase

### Step 1 — Contabo VPS & DNS Preparation
1. Provision a **Contabo VPS** running **Ubuntu 22.04 or 24.04 LTS** (recommended: at least **4 vCPU / 6–8 GB RAM** if running Coolify + Self-Hosted Supabase + Next.js + NestJS on the same server).
2. Point your DNS **A records** to your Contabo VPS IPv4 address:
   - `yourdomain.com` → `<VPS_IP>` (Next.js Storefront)
   - `api.yourdomain.com` → `<VPS_IP>` (NestJS Backend API)
   - `supabase.yourdomain.com` → `<VPS_IP>` (Self-Hosted Supabase Studio/API)
   - `coolify.yourdomain.com` → `<VPS_IP>` (Coolify Dashboard)
3. Open required firewall ports on Contabo (`ufw`):
   ```bash
   sudo ufw allow 22/tcp
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw allow 8000/tcp
   sudo ufw enable
   ```

---

### Step 2 — Install Coolify on Contabo VPS
SSH into your Contabo VPS as `root` and run the official installer:
```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash
```
Open `http://<VPS_IP>:8000`, create your Coolify admin account, and configure `https://coolify.yourdomain.com` under **Settings → Configuration**.

---

### Step 3 — Deploy Self-Hosted Supabase in Coolify
1. In Coolify, open your Project → Environment (`production`) → **+ New Resource** → **Services** → search **Supabase** (One-Click Service).
2. Set the Supabase domain to `https://supabase.yourdomain.com` and click **Deploy**.
3. Wait until all Supabase containers (`supabase-db`, `supabase-studio`, `supabase-kong`, etc.) are **Healthy**.
4. Open the **Supabase** service → **Environment Variables** and copy `POSTGRES_PASSWORD`, `ANON_KEY` (Public / Anon Key), and `SERVICE_ROLE_KEY`.
5. Supabase uses the **`postgres`** database by default (`schema=public`), which is what Supabase Studio's **Table Editor** and **SQL Editor** connect to automatically — no manual `CREATE DATABASE` step is needed.
6. Your **Direct `DATABASE_URL`** for NestJS/Prisma inside the same Coolify Docker network is:
   ```env
   DATABASE_URL="postgresql://postgres:<POSTGRES_PASSWORD>@<supabase-db-container-name>:5432/postgres?schema=public"
   ```
   *(Note: Prisma migrations always require a **direct** port `5432` connection, not transaction-mode PgBouncer.)*

---

### Step 4 — Deploy Redis in Coolify
1. Click **+ New Resource** → **Databases** → **Redis** (Redis 7).
2. Deploy it and copy the internal Redis URL (e.g., `redis://:<REDIS_PASSWORD>@<redis-container-name>:6379`).

---

### Step 5 — Deploy the NestJS Backend (`api`) in Coolify
1. Click **+ New Resource** → **Public Repository** (or connect GitHub App for private repos) → enter:
   ```text
   https://github.com/9-shen/ecoblueher.git
   ```
2. Configure build settings:
   - **Branch**: `main`
   - **Build Pack**: `Dockerfile`
   - **Base Directory**: `/backend`
   - **Dockerfile Location**: `/Dockerfile`
   - **Ports Exposes**: `4000`
   - **Domains**: `https://api.yourdomain.com`
   - **Healthcheck**: Enabled, Path `/api/health`, Port `4000`
3. Generate strong production secrets on your VPS:
   ```bash
   openssl rand -hex 32   # use for JWT_ACCESS_SECRET
   openssl rand -hex 32   # use for JWT_REFRESH_SECRET
   openssl rand -hex 32   # use for PAYMENT_WEBHOOK_SECRET
   ```
4. Add **Environment Variables** in Coolify for `ecoblueher-api`:
   ```env
   NODE_ENV=production
   PORT=4000
   # Supports comma-separated origins (e.g. root + www)
   FRONTEND_URL=https://yourdomain.com,https://www.yourdomain.com
   DATABASE_URL=postgresql://postgres:<POSTGRES_PASSWORD>@<supabase-db-container>:5432/postgres?schema=public
   REDIS_URL=redis://:<REDIS_PASSWORD>@<redis-container>:6379
   JWT_ACCESS_SECRET=<64-char-random-hex>
   JWT_REFRESH_SECRET=<64-char-random-hex>
   JWT_ACCESS_EXPIRES_IN=15m
   JWT_REFRESH_EXPIRES_IN=7d
   PAYMENT_WEBHOOK_SECRET=<64-char-random-hex>
   SUPABASE_URL=https://supabase.yourdomain.com
   SUPABASE_ANON_KEY=<YOUR_SUPABASE_ANON_PUBLIC_KEY>
   SUPABASE_SERVICE_ROLE_KEY=<YOUR_SUPABASE_SERVICE_ROLE_SECRET>
   ```
   > **Important**: Make sure `ecoblueher-api` is attached to the same Coolify Docker network as `supabase-db` (in Coolify → Server/Service Network settings: enable **"Connect to Predefined Network"**).
5. Click **Deploy**. On startup, `backend/Dockerfile` automatically executes:
   ```bash
   ./node_modules/.bin/prisma migrate deploy && node dist/main.js
   ```
   creating all **24 tables** and **19 enums** in your Self-Hosted Supabase `postgres` database (`public` schema), immediately visible in Supabase Studio.
6. Verify: `https://api.yourdomain.com/api/health` returns `{"status":"ok","service":"ecoblueher-api","database":"connected"}`.

---

### Step 6 — Deploy the Next.js Frontend (`web`) in Coolify
1. Click **+ New Resource** → **Public Repository** → `https://github.com/9-shen/ecoblueher.git`
2. Configure build settings:
   - **Branch**: `main`
   - **Build Pack**: `Dockerfile`
   - **Base Directory**: `/`
   - **Dockerfile Location**: `/Dockerfile`
   - **Ports Exposes**: `3000`
   - **Domains**: `https://yourdomain.com`
   - **Healthcheck**: Enabled, Path `/api/health`, Port `3000`
3. Add **Environment Variables** in Coolify for `ecoblueher-web` (**IMPORTANT**: check **both Build-time and Runtime** checkboxes for `APP_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Next.js bakes `NEXT_PUBLIC_*` into the client bundle at build time!):
   ```env
   NODE_ENV=production
   PORT=3000
   HOSTNAME=0.0.0.0
   APP_URL=https://yourdomain.com
   NEXT_PUBLIC_APP_URL=https://yourdomain.com
   NEXT_PUBLIC_API_URL=https://api.yourdomain.com
   API_INTERNAL_URL=https://api.yourdomain.com
   NEXT_PUBLIC_SUPABASE_URL=https://supabase.yourdomain.com
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<YOUR_SUPABASE_ANON_PUBLIC_KEY>
   ```
   > **Security**: Never expose `SUPABASE_SERVICE_ROLE_KEY` in `ecoblueher-web` or any `NEXT_PUBLIC_*` variable. Keep it strictly on `ecoblueher-api`.
   >
   > **Verify Connection**: After deploying, log into **Admin → Settings → Supabase & Database** and click **Test Connection** to verify both direct PostgreSQL (Prisma) and Self-Hosted Supabase REST (`SUPABASE_URL`, Public/Anon Key, and Service Role Secret) with live latency diagnostics.
   *(If `web` and `api` share the same Coolify Docker network, you may optionally set `API_INTERNAL_URL=http://<api-container-name>:4000` for zero-hop SSR requests.)*
4. Click **Deploy** and verify `https://yourdomain.com/api/health` returns `{"status":"ok"}`.

---

### Step 7 — Import / Seed the Database on Production (Self-Hosted Supabase)

Choose whichever method fits your workflow:

#### Option A — Fresh Seed (Recommended for Clean Production Launch)
Open Coolify → `ecoblueher-api` → **Terminal** (or run via SSH `docker exec`):
```bash
# 1. Apply migrations (already runs on boot, safe to re-run)
npx prisma migrate deploy

# 2. Seed Store Settings, 5 Payment Gateways, Default Category, MLM Tiers & Super Admin
npm run prisma:seed

# 3. (Optional) Seed starter categories, simple & variable products, and CMS blocks
npx tsx prisma/seed-catalog.ts
```

#### Option B — Export Your Local Docker Database & Import into Self-Hosted Supabase
1. **Export** from your local machine:
   ```bash
   docker compose exec -T postgres pg_dump -U ecoblueher -d ecoblueher --clean --if-exists --no-owner --no-acl > ecoblueher_backup.sql
   ```
2. **Upload** the dump to your Contabo VPS:
   ```bash
   scp ecoblueher_backup.sql root@<VPS_IP>:/root/ecoblueher_backup.sql
   ```
3. **Import** into Self-Hosted Supabase's default `postgres` database on the VPS:
   ```bash
   docker exec -i <supabase-db-container> psql -U postgres -d postgres < /root/ecoblueher_backup.sql
   ```
4. **Verify** tables & row counts:
   ```bash
   docker exec -it <supabase-db-container> psql -U postgres -d postgres -c "\dt public.*"
   ```

#### Option C — 1-Click SQL Schema Download from Dev Space (Supabase Studio)
1. In EcoBlueHer, open **Admin → Dev Space** (`/admin/dev-space`) and click **Download Supabase SQL** (or open the **SQL & Prisma DDL** tab → **Supabase Import SQL (Exact Prisma)**) to download `ecoblueher-supabase-schema.sql` (sourced directly from [`backend/prisma/migrations/20261220132715_init/migration.sql`](./backend/prisma/migrations/20261220132715_init/migration.sql) with `SET search_path TO public;` and `NOTIFY pgrst, 'reload schema';`).
2. Open `https://supabase.yourdomain.com` → **SQL Editor** → **New Query** (connected to the default `postgres` database).
3. Paste or upload `ecoblueher-supabase-schema.sql` and click **Run** to create all 24 tables, 19 enums, indexes, and foreign keys.
4. Go to **Admin → Settings → Supabase & Database** and click **Test Connection** to verify both PostgreSQL and Self-Hosted Supabase REST connectivity.

---

### Step 8 — Automated CI/CD (GitHub Deploy Webhook) & Production Checklist
- **Auto-Deploy on `git push`**: In Coolify, open both `ecoblueher-api` and `ecoblueher-web` → **Webhooks** → copy the Deploy Webhook URL and add it in GitHub (**Repo Settings → Webhooks → Add Webhook**, `application/json`, trigger on `push`).
- **No Public `anon` RLS Hack Required**: Unlike a frontend-only Vite/Supabase SPA, EcoBlueHer routes all reads/writes through **NestJS + Prisma (`DATABASE_URL`)** with Argon2id + HttpOnly JWT + RBAC guards, so you do **not** need to open public `anon` RLS policies on your PostgreSQL tables.
- [ ] Log in at `https://yourdomain.com/login` as `webmaster@9-shen.com` and **immediately change the Super Admin password** (`PATCH /api/v1/users/me` or via Admin → Customers).
- [ ] Verify `NODE_ENV=production` is set on `ecoblueher-api` so `access_token` and `refresh_token` cookies enforce `HttpOnly; Secure; SameSite=Lax`.
- [ ] Verify HTTPS redirects & SSL certificates (Let's Encrypt via Coolify Traefik/Caddy) on both `yourdomain.com` and `api.yourdomain.com`.
- [ ] Enable **Scheduled Database Backups** in Coolify (daily S3/Backblaze B2 dump of `supabase-db`).
- [ ] Configure real PayPal / YouCan Pay credentials in **Admin → Payments & Payouts** and point their webhook URLs to `https://api.yourdomain.com/api/v1/payments/webhooks/paypal` and `/youcan_pay`.
- [ ] Review [`phases/README.md`](./phases/README.md) and [`.agent/requirements/PROJECT_REQUIREMENTS.md`](./.agent/requirements/PROJECT_REQUIREMENTS.md) for full system specifications.
