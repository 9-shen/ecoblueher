# Architecture Decision Records (ADRs)

## ADR-001: Split Full-Stack Architecture (Next.js 15 Frontend + NestJS Backend)
- **Status**: Accepted
- **Context**: EcoBlueHer has complex multi-domain business logic (Retail/Wholesale checkout, Affiliate, Multi-Tier MLM, 2nd+ Order Cashback, Per-Program Payouts, Combined Wallet Waterfall, Admin Order Editing) currently prototyped in Next.js `localStorage`.
- **Decision**: Keep **Next.js 15 (App Router)** for SSR/ISR storefront, SEO, and portal UIs; build a dedicated **NestJS** backend with **PostgreSQL + Prisma ORM** for all authoritative business logic, auth/RBAC, transactions, and webhooks.
- **Consequences**: Clear separation of concerns, native DI/Guards/Pipes/Swagger in NestJS, independent scaling/deployment on Coolify, and full alignment with `prismaType` already specified in `lib/dev-schema.ts`.

## ADR-002: Base MAD Accounting with Display-Only Live FX Conversion
- **Status**: Accepted
- **Context**: Storefront supports `MAD`, `EUR`, and `USD` display currencies.
- **Decision**: Persist all monetary values (prices, order totals, commissions, cashback, wallet ledgers, payouts) strictly in **MAD** (`Decimal(12, 2)` in PostgreSQL). Convert to `EUR`/`USD` only at presentation time using server-cached exchange rates (15-min TTL, allowlisted free providers, static fallback).
- **Consequences**: Zero FX drift in financial ledgers, simple reconciliation, deterministic commission/cashback math.

## ADR-003: Isolated Per-Program Payout Buckets + Combined Wallet Waterfall
- **Status**: Accepted
- **Context**: Customers can earn from 3 distinct programs (`affiliate`, `mlm`, `cashback`) and spend earnings in-store or withdraw them.
- **Decision**: Enforce strict isolation for cash withdrawals (`affiliate` >= 200 MAD, `mlm` >= 200 MAD, `cashback` >= 50 MAD — never cross-borrowing), while allowing **Shop with Wallet** to pool all balances in deterministic waterfall order (`Store Credit -> Cashback -> Referral -> Affiliate`) with exact `wallet_source_breakdown` recorded on the order for idempotent refunds.
- **Consequences**: Prevents accounting leakage between marketing programs while maximizing customer retention via frictionless wallet checkout.

## ADR-004: Port & Reuse Existing Pure Domain Modules (`lib/*.ts`)
- **Status**: Accepted
- **Context**: The repository already contains 25+ decoupled, unit-tested domain modules (`commission-engine.ts`, `wallet-payment.ts`, `payout-balances.ts`, `cashback.ts`, `product-variants.ts`, `wholesale-pricing.ts`, `admin-order-edit.ts`, etc.).
- **Decision**: Treat these pure TypeScript modules and their unit tests as the executable specification when building NestJS services (either shared via `packages/shared` or ported verbatim into NestJS domain helpers with tests preserved).
- **Consequences**: Preserves exact business behavior, prevents regression bugs during backend migration, and speeds up NestJS implementation.
