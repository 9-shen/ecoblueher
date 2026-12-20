# Phase 4 — Orders, Retail & Wholesale Checkout & Atomic Inventory

**Status**: `done`  
**Completed**: 2026-12-20  
**Depends on**: Phase 3  
**Goal**: Execute retail & wholesale checkout, coupon validation, atomic inventory locking, Combined Shop with Wallet waterfall deduction, and post-placement Admin order editing inside PostgreSQL transactions.

---

## Backend Tasks (NestJS)
- [x] Implemented `CouponsModule` (`backend/src/coupons/`):
  - Public `POST /api/v1/coupons/validate` enforcing active flag, expiry, and `minOrderAmount` with MAD percentage/fixed math.
  - Admin CRUD (`/api/v1/admin/coupons`).
- [x] Implemented `OrdersModule` (`backend/src/orders/`):
  - Updated `JwtAuthGuard` to optionally attach authenticated `@CurrentUser()` on `@Public()` checkout routes while still allowing guest retail checkout when enabled.
  - **Checkout (`POST /api/v1/orders`)** inside `prisma.$transaction`:
    - Enforces `order_type` (`retail` vs `wholesale`) and `store_settings.wholesale_min_order_qty` (default 5 units).
    - Computes MAD totals (subtotal, coupon discount, amount/qty free-shipping rules, VAT, payment fee — waived when wallet covers 100%).
    - Atomically decrements simple (`products.stock_qty`) and variable (`product_variations.stock_qty`) inventory with conditional `gte: qty` checks (`409 Conflict` on oversell) and re-syncs parent variable stock.
    - Blocks guest wallet pay; for signed-in users, executes deterministic Combined Shop with Wallet waterfall (`Store Credit -> Cashback -> Referral -> Affiliate`) and persists `wallet_source_breakdown` + sequential `wallet_transactions` debit row.
    - Resolves affiliate attribution (blocking self-referrals) and freezes `sponsor_chain_snapshot` + `customer_order_sequence` on the order.
  - **Customer Orders**: `GET /api/v1/orders/me` and `GET /api/v1/orders/me/:id`.
  - **Admin Orders**:
    - Paginated `/api/v1/admin/orders`, detail view, timeline notes (`POST /api/v1/admin/orders/:id/notes`).
    - Post-placement editing (`PATCH /api/v1/admin/orders/:id`) with automatic stock delta reconciliation (`newQty - oldQty`) across simple & variable SKUs.
    - Status lifecycle (`PATCH /api/v1/admin/orders/:id/status`) restoring inventory once and restoring exact wallet buckets once (`walletRefunded` idempotency guard) on cancel/refund.

## Frontend Tasks (Next.js 15)
- [x] Created typed Orders & Coupons API client (`lib/orders-api.ts`) with `cache: 'no-store'` for live checkout, customer orders, and admin status transitions.

## Verification Gate
- [x] Jest unit tests pass (`backend/src/orders/order-domain.util.spec.ts` + Phases 2–3 — 13/13 passed).
- [x] Live Docker E2E checks passed: coupon validation (`40 MAD`), wholesale min-qty gate (`400`), retail checkout (`EBH-2026-6EA411`, stock `5 -> 3`), oversell lock (`409`), admin order edit stock delta (`3 -> 1`), and cancel restoration (`1 -> 5`).
- [x] Updated `.agent/memory/MEMORY.md` and `phases/README.md`.
