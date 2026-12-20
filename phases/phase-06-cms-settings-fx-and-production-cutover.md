# Phase 6 — CMS, Settings, Live FX, Reports & Production Cutover

**Status**: `done`  
**Completed**: 2026-12-20  
**Depends on**: Phase 5  
**Goal**: Implement CMS, Store Settings, Live FX, and SQL Reports in NestJS, provide complete typed Next.js API clients across all 6 domains, verify all containers & tests, and ready the multi-stage Docker stack for Coolify deployment.

---

## Backend Tasks (NestJS)
- [x] Implemented `CmsModule` (`backend/src/cms/`):
  - Public `GET /api/v1/cms/storefront` (active hero slides, homepage blocks, storefront theme & mega menu), `GET /api/v1/cms/pages/:slug`, and throttled `POST /api/v1/cms/contact`.
  - Admin CRUD for hero slides, homepage blocks, CMS pages (with server-side HTML XSS sanitization), and contact message triage.
- [x] Implemented `SettingsModule` (`backend/src/settings/`):
  - Public `GET /api/v1/settings/public` (safe storefront subset) and Admin `GET/PATCH /api/v1/admin/settings` (singleton `id = 1`, including `storefrontTheme` & `shopMegaMenu`).
- [x] Implemented `ExchangeRatesModule` (`backend/src/exchange-rates/`):
  - Public `GET /api/v1/exchange-rates` querying hardcoded allowlisted free providers (`open.er-api.com`, `frankfurter.app`) with 5-second timeout, 15-minute server cache, and static fallback.
- [x] Implemented `ReportsModule` (`backend/src/reports/`):
  - Admin `GET /api/v1/admin/reports/overview` (SQL-aggregated revenue, orders by status, commissions & payout liabilities) and `GET /api/v1/admin/reports/db-counts` (live PostgreSQL row counts across all 24 tables for Dev Space).

## Frontend Tasks (Next.js 15)
- [x] Created typed Platform API client (`lib/platform-api.ts`) covering CMS storefront, public settings, live FX rates, contact inquiry submission, admin reports, and live 24-table DB counts.

## Verification & Production Readiness Gate
- [x] Backend Jest unit tests: **22/22 passed** across 5 suites; `nest build` exited 0.
- [x] Multi-stage Docker Compose stack (`ecoblueher-web`, `ecoblueher-api`, `ecoblueher-postgres`, `ecoblueher-redis`) built cleanly and all 4 containers **healthy**.
- [x] Live E2E verification passed: CMS storefront, public settings, live FX (`open.er-api.com`, `cached2nd=True`), contact inquiry, SQL reports (`grossRevenueMad=6090`), live 24-table DB counts (`tables=24`), Swagger `HTTP 200`, Web health `ok`.
- [x] Updated `.agent/memory/MEMORY.md` and `phases/README.md`.
