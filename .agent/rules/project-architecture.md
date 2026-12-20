---
description: Core full-stack architecture rules for EcoBlueHer (Next.js 15 frontend + NestJS backend + PostgreSQL/Prisma).
---

# Project Architecture Rules

## 1. System Topology
- **Frontend (`Next.js 15` App Router)**: Owns SSR/ISR storefront rendering, SEO metadata, Customer Account UI, Admin Back Office UI, and BFF/session cookie forwarding.
- **Backend (`NestJS`)**: Owns all business state mutations, authentication/authorization (JWT + Refresh Tokens + RBAC), PostgreSQL/Prisma persistence, commission/MLM/cashback/wallet engines, inventory locking, payment gateway webhooks, and OpenAPI/Swagger documentation.
- **Shared Domain Contracts**: TypeScript interfaces, enums, and pure calculation helpers (currently in `lib/types.ts` and `lib/*.ts`) are the single source of truth. When structured as a monorepo (`apps/web`, `apps/api`, `packages/shared`, `packages/database`), keep shared types and pure domain logic in `packages/shared`.

## 2. Six Bounded Domains
Follow the exact 6-domain taxonomy defined in `lib/dev-schema.ts`:
1. **Identity & Access** (`users`, `user_addresses`, `user_payout_preferences`)
2. **Catalog & Variants** (`categories`, `products`, `product_categories`, `product_attributes`, `product_variations`)
3. **Orders & Checkout** (`coupons`, `orders`, `order_items`, `order_notes`)
4. **Affiliate & Referral** (`affiliate_links`, `mlm_levels`, `category_mlm_rules`, `commission_records`)
5. **Finance & Payouts** (`wallet_transactions`, `payout_requests`, `payment_gateways`)
6. **CMS & Store Config** (`hero_slides`, `homepage_blocks`, `cms_pages`, `contact_messages`, `store_settings`)

## 3. Environment & Configuration Hygiene
- Never commit `.env` files or secrets; always keep `.env.example` updated.
- Keep frontend (`NEXT_PUBLIC_*` only for truly public values) and backend environment variables strictly separated.
- Validate all environment variables at startup (Zod or `@nestjs/config` + `class-validator`) so the app fails fast on missing config.

## 4. Base Accounting & Multi-Currency
- All stored prices, subtotals, shipping fees, commissions, cashback, wallet balances, and payout amounts are denominated in **MAD**.
- Live FX conversion (`EUR`, `USD`) is display-only, backed by server-side cached rates (15-minute TTL with allowlisted providers and static fallback).

## 5. Testing, Memory & Phase Tracking Discipline
- Pure domain calculations must remain decoupled from UI and HTTP layers and covered by unit tests.
- Never claim a task is complete without running typecheck, linter, and relevant unit/integration tests.
- Always update `.agent/memory/MEMORY.md` and `phases/README.md` (plus the active `phases/phase-*.md`) after finishing any task, phase milestone, or architecture decision.
