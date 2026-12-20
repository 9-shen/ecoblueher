# EcoBlueHer E-commerce — Project Requirements

## 1. Product Overview
**EcoBlueHer** is a self-hosted, multi-currency (`MAD` base; `EUR`/`USD` live display), multi-language (`en`/`fr`/`ar`) e-commerce platform combining:
- **Public Storefront**: Dynamic homepage builder, Flash Sales, Category Showcase, Configurable Shop Mega Menu, Server-side paginated `/shop` with nested category & attribute facets, Variable Product detail pages with color swatches & stock-aware fallback, Retail & Wholesale B2B checkout.
- **Customer Portal (`/account/*`)**: Orders, Wholesale B2B catalog & cart, Affiliate Dashboard & Payouts, Referral Network (MLM Tree Visualizer) & Payouts, 2nd+ Order Loyalty Cashback & Payouts, Combined Earnings & Saved Payout Preferences.
- **Admin Back Office (`/admin/*`)**: Products (simple & variable, CSV import/export, rich text editor), Categories (hierarchical + SEO), Orders (manual creation + post-placement editing with stock delta sync), Customers (upline management, cycle-safe sponsor reassignment), Affiliate, MLM (global, category, and `__wholesale__` rules), Cashback, Payout approvals/declines, Payment Gateways, CMS (Storefront Card Designer, Mega Menu, Hero Slides, Pages), Reports, Settings, and Dev Space.

## 2. Target Technical Stack
| Layer | Technology | Notes |
|---|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript 5.9, Tailwind CSS v4 | SSR/ISR storefront + authenticated portals; standalone Docker output |
| **Backend API** | NestJS (TypeScript), Swagger/OpenAPI, `class-validator`, `@nestjs/throttler` | Modular REST API (`/api/v1/*`) replacing `lib/store.tsx` `localStorage` |
| **Database** | PostgreSQL 16 + Prisma ORM | 24 tables, 19 enums defined in `lib/dev-schema.ts` |
| **Cache / Jobs** | Redis + BullMQ (optional/Phase 2) | FX rate caching (15-min TTL), email notifications, async CSV import |
| **Auth** | JWT Access + Rotating Refresh Tokens (`HttpOnly` cookies) + Argon2id | RBAC roles: `super_admin`, `manager`, `support`, `customer` |
| **Deployment** | Docker multi-stage builds on Coolify (VPS) | `/api/health` endpoint for zero-downtime healthchecks |

## 3. Data Model Summary (24 Tables across 6 Domains)
Source of truth: [lib/dev-schema.ts](../../lib/dev-schema.ts).

1. **Identity & Access**: `users`, `user_addresses`, `user_payout_preferences`
2. **Catalog & Variants**: `categories`, `products`, `product_categories`, `product_attributes`, `product_variations`
3. **Orders & Checkout**: `coupons`, `orders`, `order_items`, `order_notes`
4. **Affiliate & Referral**: `affiliate_links`, `mlm_levels`, `category_mlm_rules`, `commission_records`
5. **Finance & Payouts**: `wallet_transactions`, `payout_requests`, `payment_gateways`
6. **CMS & Store Config**: `hero_slides`, `homepage_blocks`, `cms_pages`, `contact_messages`, `store_settings`

## 4. Core Functional Workflows (6 Pillars)
1. **Retail & Wholesale Checkout + Admin Order Editing**: Isolated retail/wholesale carts, wholesale min qty gate (default 5), amount/qty free-shipping rules, atomic stock deduction, post-placement admin order editing with stock delta sync.
2. **Variable Products & Server-Side Shop Pagination**: Color × Size matrices (up to 64 SKUs), hex swatches, smart in-stock fallback, paginated `/shop` filtering by nested categories & attribute facets.
3. **Storefront Card Designer & Mega Menu CMS**: Global + per-section Grid/Carousel overrides, dual-CTA commerce cards, configurable desktop & mobile mega menu.
4. **Affiliate (% or Fixed) & Multi-Tier Referral Engine**: First-party `?ref=` attribution, self-referral block, product -> partner -> store commission precedence, cycle-safe sponsor chains, category & `__wholesale__` MLM rules, conflict policies (`stack`, `affiliate_priority`, `mlm_only`, `affiliate_only`).
5. **Independent Per-Program Payouts & Combined Wallet Waterfall**: Strictly isolated withdrawable buckets (`affiliate` >= 200 MAD, `mlm` >= 200 MAD, `cashback` >= 50 MAD), combined Shop with Wallet waterfall (`Store Credit -> Cashback -> Referral -> Affiliate`), 2nd+ order cashback, idempotent exact-bucket refund restoration (`wallet_refunded`).
6. **Live Multi-Currency, Hybrid SSR & Security**: Base MAD accounting, live FX (`EUR`/`USD`) via allowlisted providers with 15-min cache & fallback, transport password stripping, rich-HTML sanitization, `SafeImage` URL validation.

## 5. Non-Functional Requirements
- **ACID Financial Integrity**: All stock, order, commission, cashback, wallet, and payout mutations execute inside PostgreSQL transactions.
- **Security**: Argon2id password hashing, RBAC guards on all admin/account routes, rate limiting, Helmet headers, strict DTO whitelisting, stored-XSS sanitization.
- **Performance**: Zero N+1 queries; server-side pagination on all catalog, order, customer, commission, and ledger tables; Next.js RSC caching with tag revalidation for public catalog/CMS.
- **Testability**: Preserve deterministic unit tests for all domain math (`lib/*.test.ts`) + NestJS unit (`*.spec.ts`) and e2e (`*.e2e-spec.ts`) suites.
