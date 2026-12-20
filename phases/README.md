# EcoBlueHer — Full-Stack Implementation Phases (Next.js 15 + NestJS)

This folder holds the phased full-stack execution plan for **EcoBlueHer E-commerce**, covering both the **NestJS + PostgreSQL (Prisma) backend** and the **Next.js 15 frontend** cutover from `localStorage` (`lib/store.tsx`) to live APIs.

> **Tracking Rule**: Whenever a task or phase is completed, update the checkboxes here, in the corresponding phase file, and in [`.agent/memory/MEMORY.md`](../.agent/memory/MEMORY.md).

## Phase Overview & Progress

| Phase | Scope (Backend + Frontend) | Status | Plan File |
|---|---|---|---|
| **Phase 1** | Backend Foundation, Docker Compose (Postgres + Redis) & Validated Prisma Schema (24 tables / 19 enums) | `done` | [phase-01-backend-foundation-and-database.md](./phase-01-backend-foundation-and-database.md) |
| **Phase 2** | Auth (Argon2id + HttpOnly JWT), RBAC, Users & Frontend Auth/API Client Cutover | `done` | [phase-02-auth-rbac-and-users.md](./phase-02-auth-rbac-and-users.md) |
| **Phase 3** | Catalog, Variable Products, Swatches, CSV & Storefront/Admin Catalog Cutover | `done` | [phase-03-catalog-variants-and-storefront.md](./phase-03-catalog-variants-and-storefront.md) |
| **Phase 4** | Retail/Wholesale Checkout, Atomic Stock, Wallet Waterfall & Admin Order Editing | `done` | [phase-04-orders-checkout-and-inventory.md](./phase-04-orders-checkout-and-inventory.md) |
| **Phase 5** | Affiliate, Multi-Tier Referral (MLM), 2nd+ Order Cashback, Per-Program Payouts & Payments | `done` | [phase-05-growth-commissions-and-finance.md](./phase-05-growth-commissions-and-finance.md) |
| **Phase 6** | CMS, Storefront Theme, Mega Menu, Live FX, Reports, E2E QA & Coolify Production Deploy | `done` | [phase-06-cms-settings-fx-and-production-cutover.md](./phase-06-cms-settings-fx-and-production-cutover.md) |

## Architecture & Source-of-Truth References
- **Schema & Workflows Blueprint**: [lib/dev-schema.ts](../lib/dev-schema.ts) (live preview at `http://localhost:3000/admin/dev-space`)
- **Domain Types & Pure Engines**: [lib/types.ts](../lib/types.ts) & 30 unit-tested modules in `lib/*.ts`
- **Project Requirements**: [`.agent/requirements/PROJECT_REQUIREMENTS.md`](../.agent/requirements/PROJECT_REQUIREMENTS.md)
- **Living Memory**: [`.agent/memory/MEMORY.md`](../.agent/memory/MEMORY.md)
- **ADRs**: [`.agent/memory/ARCHITECTURE_DECISIONS.md`](../.agent/memory/ARCHITECTURE_DECISIONS.md)
