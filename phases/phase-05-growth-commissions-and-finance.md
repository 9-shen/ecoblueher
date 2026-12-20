# Phase 5 — Growth Engines (Affiliate, MLM, Cashback) & Finance (Wallet, Payouts, Payments)

**Status**: `done`  
**Completed**: 2026-12-20  
**Depends on**: Phase 4  
**Goal**: Port EcoBlueHer's Affiliate, Multi-Tier Referral (MLM), 2nd+ Order Cashback, Strictly Isolated Per-Program Payouts, and Payment Gateway webhooks to NestJS + PostgreSQL.

---

## Backend Tasks (NestJS)
- [x] Implemented `GrowthModule` (`backend/src/growth/`):
  - Pure engine (`commission-domain.util.ts`): Affiliate precedence (Product -> Partner -> Store, `%` or fixed MAD/unit), multi-tier MLM using frozen `sponsor_chain_snapshot`, `category_mlm_rules` + `__wholesale__` sentinel, all 4 conflict policies (`stack`, `affiliate_priority`, `mlm_only`, `affiliate_only`), and 2nd+ order loyalty cashback (`customerOrderSequence >= 2`).
  - Wired transactionally into `OrdersService`: creates `pending` commissions + `pending` cashback on placement; approves commissions & credits cashback into isolated per-program buckets + `wallet_transactions` on `delivered`/`completed`; reverses them on `cancelled`/`refunded`.
  - Endpoints: affiliate links CRUD + public click tracking, `/api/v1/growth/earnings` (isolated per-program stats), `/api/v1/growth/network` (multi-tier downline tree), Admin `/api/v1/admin/commissions`, `/api/v1/admin/mlm/levels`, and `/api/v1/admin/mlm/category-rules`.
- [x] Implemented `FinanceModule` (`backend/src/finance/`):
  - Paginated wallet ledger (`GET /api/v1/wallet/transactions`).
  - Strictly isolated per-program payouts (`GET /api/v1/payouts/me`, `POST /api/v1/payouts`, Admin `GET /api/v1/admin/payouts`, `PATCH /api/v1/admin/payouts/:id/status`): enforces `affiliate`/`mlm` >= 200 MAD and `cashback` >= 50 MAD, blocks cross-program borrowing, and restores the exact bucket + `wallet_balance` once on decline/reject.
  - Payment Gateways (`GET /api/v1/payment-gateways`, Admin `GET/PATCH /api/v1/admin/payment-gateways/:id`) and HMAC-SHA256 signed idempotent webhooks (`POST /api/v1/payments/webhooks/:provider` for `paypal` & `youcan_pay`).

## Frontend Tasks (Next.js 15)
- [x] Created typed Growth & Finance API client (`lib/growth-finance-api.ts`) with `cache: 'no-store'` for earnings, network tree, wallet ledger, and per-program payout requests.

## Verification Gate
- [x] Jest unit tests pass (`commission-domain.util.spec.ts`, `finance.service.spec.ts`, plus Phases 2–4 — **22/22 passed**).
- [x] Live Docker E2E checks passed:
  - Order #1 (`3000 MAD`): `seq=1`, cashback blocked, Affiliate (`240 MAD`) + MLM Tier 1 (`150 MAD`) approved into isolated buckets on delivery (`combined=390 MAD`).
  - Order #2 (`3000 MAD`): `seq=2`, `5 MAD` cashback unlocked and credited to buyer's `cashback` bucket on delivery; admin `affiliate` rose to `480 MAD`.
  - Cross-program payout borrowing blocked (`HTTP 400`).
  - `200 MAD` Affiliate payout (`480 -> 280`) declined -> exact bucket restored (`280 -> 480`).
- [x] Updated `.agent/memory/MEMORY.md` and `phases/README.md`.
