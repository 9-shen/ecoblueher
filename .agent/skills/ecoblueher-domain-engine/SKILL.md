---
name: ecoblueher-domain-engine
description: >-
  Domain-specific business rules and pure calculation modules for EcoBlueHer
  E-commerce. Use when implementing or porting checkout, wholesale pricing,
  variable products, Affiliate/MLM commissions, 2nd+ order cashback, combined
  Shop with Wallet waterfall, or independent per-program payouts to NestJS.
---

# EcoBlueHer Domain Engine Skill

All core business math is already implemented and unit-tested in `lib/*.ts` (runnable via `node --test lib/*.test.ts`). **Always inspect the corresponding `lib/*.ts` module and its `*.test.ts` file before implementing or modifying that domain in NestJS.**

## 1. Retail vs Wholesale Checkout & Order Editing
- **Reference Modules**: `lib/wholesale-pricing.ts`, `lib/admin-order.ts`, `lib/admin-order-edit.ts`, `lib/order-status.ts`.
- **Cart Isolation**: Retail cart and Wholesale B2B cart are strictly separate. Wholesale enforces `store_settings.wholesale_min_order_qty` (default: 5 units).
- **Totals**: Subtotal -> Coupon discount -> Shipping (amount threshold OR quantity threshold for free shipping) -> VAT (default 0%) -> Payment gateway fee (waived when wallet covers 100%).
- **Post-Placement Admin Order Editing**: Adding/removing items or changing quantities reconciles stock deltas (`oldQty - newQty`) across simple and variable SKUs, then re-syncs totals, commissions, and cashback.

## 2. Variable Products & Color Swatches
- **Reference Modules**: `lib/product-variants.ts`, `lib/shop-catalog-query.ts`, `lib/product-csv.ts`.
- **Matrix**: Up to 64 combinations (`Color × Size` or custom attributes). Regenerating combinations must preserve existing SKU, price, wholesale price, stock, and image overrides by normalized attribute key.
- **Normalization**: Whenever a variation's stock or price changes, recalculate parent product summary fields (total stock, min/max price).

## 3. Affiliate & Multi-Tier Referral (MLM) Commissions
- **Reference Modules**: `lib/commission-engine.ts`, `lib/referral-upline.ts`, `lib/affiliate-stats.ts`, `lib/admin-customer.ts`.
- **Affiliate Attribution**: `?ref=` first-party cookie honors `affiliate_cookie_days`, `first_click` / `last_click` model, and blocks self-referrals.
- **Rate Precedence**: Product override (`%` or fixed MAD/unit) -> Partner override (`users.affiliate_commission_type`) -> Store default.
- **MLM Rules**: Freeze `sponsor_chain_snapshot = [Tier1, Tier2, Tier3...]` at checkout. Resolve category-specific rules (`category_mlm_rules`, including `"__wholesale__"` key) before falling back to global `mlm_levels`.
- **Conflict Policy**: Enforce `store_settings.program_policy` (`stack`, `affiliate_priority`, `mlm_only`, `affiliate_only`).
- **Lifecycle**: `pending` on placement -> `approved` on delivery/completion (credits beneficiary's isolated `affiliate` or `mlm` bucket) -> `reversed` on cancel/refund.
- **Graph Integrity**: Block sponsor cycles (`wouldCreateSponsorCycle`); deleting a user re-links direct downlines to the deleted user's upline.

## 4. Independent Per-Program Payouts & Combined Wallet Waterfall
- **Reference Modules**: `lib/payout-balances.ts`, `lib/wallet-payment.ts`, `lib/cashback.ts`, `lib/payout-preferences.ts`.
- **Strict Withdrawal Isolation**:
  - `affiliate` balance -> Affiliate Payouts only (min 200 MAD).
  - `mlm` balance -> Referral Payouts only (min 200 MAD).
  - `cashback` balance -> Cashback Payouts only (min 50 MAD).
  - Declining/rejecting a payout restores that exact program bucket + `wallet_balance`.
- **Combined Shop with Wallet Waterfall**:
  - Signed-in users only (no guests).
  - Deduct deterministically in order: `Store Credit -> Cashback -> Referral (MLM) -> Affiliate`.
  - Store `wallet_source_breakdown` on the order; on cancel/refund, restore every dirham back to its exact origin bucket once (guarded by `wallet_refunded`).
- **2nd+ Order Loyalty Cashback**: Unlocks starting on order #2 (`countCustomerQualifyingOrders`).

## 5. Multi-Currency & Storefront CMS
- **Reference Modules**: `lib/exchange-rates.ts`, `lib/storefront-theme.ts`, `lib/mega-menu.ts`, `lib/homepage-sections.ts`, `lib/security-utils.ts`.
- Base accounting is **MAD**; live FX converts display prices to `EUR`/`USD` with 15-min server cache and static fallback.
- CMS configs (`storefront_theme`, `shop_mega_menu`) normalize missing keys with safe defaults.
