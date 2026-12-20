---
description: Security, authentication, RBAC, and financial ledger invariants for EcoBlueHer.
---

# Security & Financial Integrity Rules

## 1. Authentication & Authorization (RBAC)
- Replace prototype `localStorage` plaintext passwords (`lib/types.ts` `User.password`) with **Argon2id** (or bcrypt >= 12 rounds) hashed `passwordHash` in NestJS.
- Issue short-lived JWT access tokens + rotating refresh tokens stored in `HttpOnly`, `Secure`, `SameSite=Lax` cookies (never expose refresh tokens to `localStorage`).
- Enforce RBAC via NestJS `JwtAuthGuard` + `RolesGuard` (`@Roles('super_admin', 'manager', 'support', 'customer')`).
- Never leak `passwordHash` or private payout details in API responses or SSR props (preserve `sanitizeUsersForTransport()` behavior).

## 2. Financial & Ledger Invariants (Non-Negotiable)
- **Per-Program Balance Isolation**: `affiliate`, `mlm` (Referral), and `cashback` balances MUST remain strictly isolated for withdrawals. Withdrawals NEVER borrow across programs.
  - Affiliate & Referral minimum payout threshold: **200 MAD** (configurable via `store_settings`).
  - Cashback minimum payout threshold: **50 MAD** (configurable via `store_settings`).
  - Declining/rejecting a payout restores the exact program bucket and `wallet_balance` atomically.
- **Combined Shop with Wallet Waterfall**:
  - Guest users CANNOT use wallet credit.
  - Retail & Wholesale checkout may spend combined earnings in deterministic waterfall order: `Store Credit -> Cashback -> Referral (MLM) -> Affiliate`.
  - Persist `wallet_source_breakdown` on the order so cancellations/refunds restore every dirham back to its exact origin bucket **once** (guarded by idempotency flag `wallet_refunded`).
- **2nd+ Order Loyalty Cashback**: Cashback unlocks strictly starting on a customer's 2nd qualifying order.
- **Immutable Ledger**: Every balance change appends a `wallet_transactions` row with sequential `balance_after` and reference IDs. Never mutate historical ledger entries.

## 3. Affiliate & MLM Graph Safety
- Block self-referrals during affiliate attribution.
- Freeze `sponsor_chain_snapshot` at checkout time so future upline edits never retroactively corrupt historical commissions.
- Validate sponsor updates with cycle detection (`wouldCreateSponsorCycle`) to prevent circular upline graphs.
- Deleting a user must re-link direct downlines to the deleted user's upline (`deleteCustomerSafely` semantics) so the Referral tree never breaks.

## 4. Atomic Inventory & Concurrency
- Order placement and post-placement Admin order editing must adjust stock atomically inside a DB transaction using row-level checks (`stockQty >= requestedQty`) to prevent overselling under concurrent checkouts.
- Variable products decrement `product_variations.stock_qty` and recalculate parent summary stock/price bounds.

## 5. Web & Input Security
- Sanitize all rich HTML product/CMS descriptions server-side (preserving `lib/rich-html.ts` allowlist discipline) to prevent stored XSS.
- Enforce rate limiting (`@nestjs/throttler`) on `/auth/*`, `/checkout`, `/payouts`, and `/contact` endpoints.
- Validate all external URLs (exchange-rate providers must use hardcoded allowlists with 5s timeout; no SSRF).
