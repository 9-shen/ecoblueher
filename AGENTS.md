---
description: Root agent instructions for EcoBlueHer E-commerce (Next.js 15 frontend + NestJS backend).
---

# EcoBlueHer E-commerce — Agent Guide

Welcome to **EcoBlueHer** (`EcoBlueHer-Ecommerce`), a full-featured e-commerce platform with Storefront, Customer Portal, Wholesale B2B, Affiliate Program, Multi-Tier Referral (MLM) Network, Loyalty Cashback, Combined Wallet Payments, and Admin Back Office.

## Target Stack
- **Frontend**: Next.js 15 (App Router), React 19, TypeScript 5.9, Tailwind CSS v4, Motion, Recharts, Lucide Icons.
- **Backend**: NestJS (modular TypeScript API), PostgreSQL + Prisma ORM (following the 24-table schema in `lib/dev-schema.ts`), Redis/BullMQ (for caching/FX/async jobs), Swagger/OpenAPI.
- **Deployment**: Docker (multi-stage standalone builds) on Coolify / VPS.

## Current State
The repository currently contains the complete **Next.js 15 frontend & prototype** (`app/`, `components/`, `lib/`), using `localStorage` (`lib/store.tsx`) and 30+ unit-tested pure domain modules in `lib/*.ts`. The database schema blueprint (24 tables, 19 enums, 6 workflows) lives in `lib/dev-schema.ts`. We are migrating persistence, auth, and business execution to a **NestJS + PostgreSQL (Prisma)** backend while keeping Next.js as the frontend.

## Workspace `.agent/` Structure
- **Rules** (`.agent/rules/`):
  - `project-architecture.md` — Full-stack boundaries, monorepo/service conventions, MAD base accounting.
  - `nextjs-frontend.md` — Next.js 15 App Router, RSC vs Client boundaries, API integration, Tailwind v4.
  - `nestjs-backend.md` — NestJS modular architecture, DI, DTO validation, PrismaService, RBAC, Swagger.
  - `security-and-finance.md` — Financial invariants (wallet waterfall, per-program isolation, cycle-safe MLM, atomic stock) & security.
- **Skills** (`.agent/skills/`):
  - `nestjs-best-practices` — Production NestJS patterns (40+ rules across architecture, DI, security, testing, error handling).
  - `nestjs-prisma-postgres` — NestJS + Prisma + PostgreSQL transactions, N+1 prevention, error mapping, decimal money handling.
  - `nextjs-nestjs-integration` — Full-stack contracts, auth cookies/JWT, RSC/client fetching, migrating `lib/store.tsx` to NestJS.
  - `ecoblueher-domain-engine` — EcoBlueHer business logic (commissions, MLM, cashback, wallet waterfall, variants, wholesale).
- **Requirements** (`.agent/requirements/`):
  - `PROJECT_REQUIREMENTS.md` — Complete functional/non-functional spec (6 domains, 24 tables, 19 enums, 6 workflows).
  - `NESTJS_BACKEND_ROADMAP.md` — Phased migration plan from Next.js prototype to NestJS + PostgreSQL backend.
- **Phases** (`phases/`):
  - `README.md` — Master progress tracker for all 6 full-stack (Next.js + NestJS) phases (`phase-01` through `phase-06`).
- **Memory** (`.agent/memory/`):
  - `MEMORY.md` — Living project state, key invariants, and active context.
  - `ARCHITECTURE_DECISIONS.md` — Architecture Decision Records (ADRs).
  - `GLOBAL_SKILLS_MAP.md` — Mapping of global skills (`~/.gemini/config/skills`) + external NestJS skill sources.

## Non-Negotiable Principles
1. **Base Currency is MAD**: Persist all monetary values, commissions, and balances in MAD (integer minor units or `Decimal(12,2)`). Convert to EUR/USD only at display time.
2. **Reuse Pure Domain Logic**: Preserve and port the unit-tested pure math in `lib/*.ts` (e.g., `commission-engine.ts`, `wallet-payment.ts`, `payout-balances.ts`, `cashback.ts`, `product-variants.ts`, `wholesale-pricing.ts`) rather than rewriting from scratch without tests.
3. **Strict Financial Atomicity**: Every order placement, edit, cancellation, refund, commission approval, and payout must execute inside a database transaction (`prisma.$transaction`).
4. **Verify Before Completing**: Run `npm run lint`, TypeScript typecheck (`npx tsc --noEmit`), and unit tests (`node --test lib/*.test.ts` / NestJS Jest tests) after changes.
5. **Always Update Memory & Phase Tracking**: After completing any milestone, task, or architectural decision, always update `.agent/memory/MEMORY.md` and the checkboxes/status in `phases/README.md` and the active `phases/phase-*.md` file.
