# EcoBlueHer — Living Project Memory

> Last updated: 2026-12-20  
> **MANDATORY**: Always update this file AND `phases/README.md` (plus the active `phases/phase-*.md` file) after completing any milestone, phase task, schema/architecture change, or environment setup.

## Current Project State (ALL 6 PHASES COMPLETE)
- **Repository**: `d:\Projects\EcoBlueHer` (`main` branch).
- **Frontend (`Next.js 15` App Router + React 19 + Tailwind CSS v4)**:
  - Complete typed API client suite ready for every domain: `lib/api-client.ts`, `lib/auth-api.ts`, `lib/catalog-api.ts`, `lib/orders-api.ts`, `lib/growth-finance-api.ts`, `lib/platform-api.ts`, `lib/server-api.ts`.
  - **Live PostgreSQL Hydration**: Removed `daratlas_state_v1` `localStorage` dump & `SEED_*` client hydration from `lib/store.tsx`; frontend now purges legacy `localStorage` state and hydrates 100% from NestJS `GET /api/v1/bootstrap` (role-scoped). `/api/shop/products` proxies live PostgreSQL catalog, and `/admin/mlm` tree depth is capped to configured commission tiers (no extra `+ 1` Tier 4).
- **Backend (`NestJS 11` + `Prisma 6` + `PostgreSQL 16` + `Redis 7` in `backend/`)**:
  - **24 models / 19 enums** migrated (`20261220132715_init`) and idempotently seeded (`backend/prisma/seed.ts`).
  - **12 Domain Modules**: `AuthModule`, `UsersModule`, `CategoriesModule`, `ProductsModule`, `CouponsModule`, `OrdersModule`, `GrowthModule`, `FinanceModule`, `CmsModule`, `SettingsModule`, `ExchangeRatesModule`, `ReportsModule`, plus `PrismaModule` & `HealthModule`.
  - **Test Suite**: **22/22 Jest unit tests passing** across 5 suites (cycle-safe sponsor, safe delete downline re-link, XSS sanitization, Cartesian variations, wallet waterfall + restoration, 4 commission policies, 2nd+ order cashback, strict per-program payout isolation & decline refund).
- **Docker Runtime (Active — All 4 Services Healthy)**:
  - `ecoblueher-web` (`http://localhost:3000`, health: `/api/health`) — **healthy**
  - `ecoblueher-api` (`http://localhost:4000`, health: `/api/health`, Swagger: `/api/docs`) — **healthy**
  - `ecoblueher-postgres` (`localhost:5432`, DB: `ecoblueher`) — **healthy**
  - `ecoblueher-redis` (`localhost:6379`) — **healthy**
- **Live PostgreSQL Catalog (`backend/prisma/seed-catalog.ts`)**: 10 nested categories (4 root + 6 subcategories), 14 published products (5 simple + 6 variable products with 38 SKU variations, hex color swatches, sizes & wholesale prices), hero slide, 4 homepage blocks, `/about` CMS page, and `WELCOME10` coupon.
- **Seeded Credentials (Dev Only)**:
  - Super Admin: `webmaster@9-shen.com` / `1234567890`
  - Demo 3-Tier Referral Network (all password `1234567890`):
    - Root Affiliate: `nadia@ecoblueher.com` (`ECO-NADIAB-6E66`)
    - Tier 1 (under Nadia): `youssef@ecoblueher.com` (`ECO-YOUSSE-6F95`)
    - Tier 2 (under Youssef): `salma@ecoblueher.com` (`ECO-SALMAC-0F31`)
    - Tier 3 (under Salma): `karim@ecoblueher.com` (`ECO-KARIMI-D505`)
  - Regular Customer (no sponsor): `customer@ecoblueher.com` / `1234567890`

## Phase Progress Tracker (Full-Stack: Next.js + NestJS)
See [phases/README.md](../../phases/README.md) for full details.
- [x] **Phase 1**: Backend Foundation, Docker Compose (Postgres + Redis) & Validated Prisma Schema (`phases/phase-01-backend-foundation-and-database.md`)
- [x] **Phase 2**: Auth (Argon2id + HttpOnly JWT), RBAC, Users & Frontend Auth Cutover (`phases/phase-02-auth-rbac-and-users.md`)
- [x] **Phase 3**: Catalog, Variable Products, Swatches, CSV & Storefront/Admin Cutover (`phases/phase-03-catalog-variants-and-storefront.md`)
- [x] **Phase 4**: Retail/Wholesale Checkout, Atomic Stock, Wallet Waterfall & Admin Order Editing (`phases/phase-04-orders-checkout-and-inventory.md`)
- [x] **Phase 5**: Affiliate, Multi-Tier MLM, 2nd+ Order Cashback, Per-Program Payouts & Payments (`phases/phase-05-growth-commissions-and-finance.md`)
- [x] **Phase 6**: CMS, Storefront Theme, Mega Menu, Live FX, Reports, E2E QA & Coolify Deploy (`phases/phase-06-cms-settings-fx-and-production-cutover.md`)

## Optional Next Enhancements
- Incrementally swap remaining prototype UI pages (`app/shop`, `app/checkout`, `app/account/*`, `app/admin/*`) from `useApp()` `localStorage` state to the new `lib/*-api.ts` hooks/functions and remove `daratlas_state_v1` seeding once all UI views are cut over.
- Add Redis-backed refresh-token revocation list & BullMQ async email/CSV workers if high-volume traffic requires it.

## Active Work Log
- **2026-12-20**:
  - Cloned repo, created `.agent/` workspace, root `AGENTS.md`, and 6-phase plan in `phases/`.
  - **Completed Phases 1–6**: Full NestJS 11 + Prisma 6 + PostgreSQL 16 + Redis 7 backend covering all 24 tables, 19 enums, 6 business workflows, 12 NestJS domain modules, 22/22 unit tests, Swagger UI (`/api/docs`), typed Next.js API clients, Docker Desktop multi-container stack (all 4 services healthy), and live E2E verification across every phase.
  - **Full Frontend → PostgreSQL Persistence Audit**: Audited every mutation in `lib/store.tsx` and wired all 18 remaining actions (products CRUD/duplicate, categories CRUD, retail & wholesale checkout, admin order edit/status/notes, affiliate status/links, MLM levels, payouts request/status/preference, payment gateways, profile & contact messages) directly to NestJS PostgreSQL endpoints with automatic `refreshFromDatabase()` sync; verified live end-to-end persistence (`Category → Product → Order → Atomic Stock 10→8 → Status=processing`).
  - **Supabase & Contabo VPS Control Center**: Added `components/admin/SupabaseControlCenter.tsx` (in Admin Settings → `Supabase & Database`), `docker-compose.prod.yml` (Local Dev vs Production Docker mode), cached `prisma generate` in `backend/Dockerfile`, and Super Admin endpoints (`POST /api/v1/admin/settings/db-action` for migrate/seed, `POST /api/v1/admin/settings/sync-to-supabase`, `GET /api/v1/admin/settings/export-data-sql`, `POST /api/v1/admin/settings/trigger-coolify-deploy`, plus live `runtimeMode`, `dbSummary` & `tableCounts` on `supabase-status`).
  - **Category & Specific Product Affiliate Rules**: Added Referral-style category affiliate commission rules (`percentage` or `fixed` MAD/unit, enable/disable, ancestor inheritance) + specific product affiliate override studio + live Affiliate Commission Simulator in `components/admin/AffiliateCommissionRulesPanel.tsx` on `/admin/affiliate`, with full 4-level precedence (**Product → Category → Partner → Global Default**) in both `lib/commission-engine.ts` and `backend/src/growth/commission-domain.util.ts` (23/23 Jest tests passing) and direct PostgreSQL persistence via `PATCH /api/v1/admin/settings` and `PATCH /api/v1/admin/products/:id`.
  - **Brand Logo & Favicon**: Added official EcoBlueHer logo (`public/logo.png`, `public/favicon.png`, `app/icon.png`), reusable `components/BrandLogo.tsx` (with live `useDynamicFavicon`), rendered across storefront header/footer and admin sidebar, and added full Brand Logo & Favicon controls (upload, URL, height slider, show-name toggle, reset) in `app/admin/settings/page.tsx` persisted via `store_settings.storefront_theme`.
  - **Self-Hosted Supabase & Coolify Deployment**: Added `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` env validation (`backend/src/common/config/env.validation.ts`), live connection diagnostic endpoints (`GET /api/v1/admin/settings/supabase-status`, `POST /api/v1/admin/settings/test-supabase`, and `GET /api/v1/admin/settings/supabase-schema-sql`, restricted to `super_admin`), full-width enhanced Admin Settings UI with icon tabs (`app/admin/settings/page.tsx`), 1-click `ecoblueher-supabase-schema.sql` download & 3-step Supabase Studio import banner in Dev Space (`components/admin/DevSpaceView.tsx`), missing `NEXT_PUBLIC_*` build ARGs in root `Dockerfile`, `./node_modules/.bin/prisma migrate deploy` with `CHECKPOINT_DISABLE=1` in `backend/Dockerfile`, `trust proxy` + multi-origin `FRONTEND_URL` CORS in `backend/src/main.ts`, and updated `docker-compose.yml` & `README.md` (using default Supabase `postgres` DB).
