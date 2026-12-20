# NestJS Backend Migration Roadmap

This roadmap tracks the evolution of EcoBlueHer from its current Next.js 15 `localStorage` prototype (`lib/store.tsx`) to a production **Next.js 15 + NestJS + PostgreSQL (Prisma)** architecture.

## Recommended Monorepo / Service Layout
```text
EcoBlueHer/
├── apps/
│   ├── web/              # Current Next.js 15 frontend (app/, components/, hooks/, public/)
│   └── api/              # New NestJS backend (src/modules/*, prisma/, test/)
├── packages/
│   └── shared/           # Shared types (lib/types.ts) & pure domain engines (lib/*.ts)
├── .agent/               # Agent rules, skills, requirements, and memory
├── docker-compose.yml    # Local Postgres + Redis + API + Web
└── AGENTS.md
```
*(Alternatively, keep Next.js at root and add `backend/` for NestJS if a zero-move migration is preferred.)*

## Phase 1 — Backend Foundation & Database
- [ ] Scaffold NestJS app (`@nestjs/cli`) with TypeScript strict mode, Helmet, CORS, global `ValidationPipe`, `PrismaExceptionFilter`, structured logging, Swagger (`/api/docs`), and `/api/health`.
- [ ] Translate `lib/dev-schema.ts` (24 tables, 19 enums, indexes) into `prisma/schema.prisma` using `Decimal(12,2)` for all MAD monetary fields.
- [ ] Create initial Prisma migration + idempotent `prisma/seed.ts` ported from `lib/seed.ts`.
- [ ] Add `docker-compose.yml` (PostgreSQL 16 + Redis) and NestJS multi-stage `Dockerfile` for Coolify.

## Phase 2 — Identity, Auth & RBAC
- [ ] Implement `AuthModule` (Argon2id hashing, JWT access + rotating `HttpOnly` refresh cookies, `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me`).
- [ ] Implement global `JwtAuthGuard` + `@Public()` + `RolesGuard` (`super_admin`, `manager`, `support`, `customer`).
- [ ] Implement `UsersModule` (profile, addresses, payout preferences, admin customer CRUD, cycle-safe sponsor update, safe delete with downline re-linking).

## Phase 3 — Catalog, Variants & Storefront API
- [ ] Implement `CategoriesModule` (hierarchical tree, slug uniqueness, SEO metadata).
- [ ] Implement `ProductsModule` (simple & variable products, Cartesian variation generator preserving overrides, parent summary normalization, CSV import/export, rich HTML sanitization).
- [ ] Port `/api/shop/products` (`lib/shop-catalog-query.ts`) to NestJS `GET /api/v1/shop/products` with PostgreSQL filtering, attribute facets, and pagination.

## Phase 4 — Orders, Checkout & Atomic Inventory
- [ ] Implement `CouponsModule` and `OrdersModule`:
  - Retail & Wholesale checkout (`wholesale_min_order_qty` enforcement).
  - Atomic stock decrement (`stockQty >= qty`) inside `prisma.$transaction`.
  - Combined Shop with Wallet waterfall deduction (`wallet_source_breakdown`).
  - Post-placement Admin order editing (`PATCH /api/v1/admin/orders/:id`) with stock delta reconciliation.
  - Status lifecycle transitions (`pending_payment`, `awaiting_wire`, `processing`, `shipped`, `delivered`, `completed`, `cancelled`, `refunded`).

## Phase 5 — Growth (Affiliate, MLM, Cashback) & Finance (Wallet, Payouts, Payments)
- [ ] Port `lib/commission-engine.ts` into `CommissionsModule` (Affiliate `%`/fixed precedence, frozen `sponsor_chain_snapshot`, `category_mlm_rules` + `__wholesale__`, conflict policies).
- [ ] Port `lib/cashback.ts` into `CashbackModule` (2nd+ qualifying order unlock, reversal on cancel/refund).
- [ ] Port `lib/wallet-payment.ts` & `lib/payout-balances.ts` into `WalletModule` & `PayoutsModule` (strictly isolated per-program withdrawals, decline refunds, immutable `wallet_transactions` ledger).
- [ ] Implement `PaymentsModule` (COD, Wire, PayPal, YouCan Pay webhooks with signature verification).

## Phase 6 — CMS, Settings, Exchange Rates & Frontend Cutover
- [ ] Implement `CmsModule` (`hero_slides`, `homepage_blocks`, `cms_pages`, `contact_messages`), `SettingsModule` (`store_settings` including `storefront_theme` & `shop_mega_menu`), and `ExchangeRatesModule` (15-min Redis/memory cache + allowlisted providers).
- [ ] Replace `lib/store.tsx` `localStorage` calls in Next.js with typed `lib/api-client.ts` + RSC fetching + `revalidateTag` hooks.
- [ ] Run full E2E verification (checkout, wallet waterfall, affiliate/MLM commissions, payouts, admin edits) and deploy via Coolify.
