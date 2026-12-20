# ecoblueher

Full-stack **EcoBlueHer E-Commerce Platform** built with **Next.js 15 (App Router)** frontend + **NestJS 11 + PostgreSQL 16 (Prisma) + Redis 7** backend, packaged with Docker Compose for local Docker Desktop and Coolify VPS deployment.

## Architecture
- **Frontend (`http://localhost:3000`)**: Next.js 15, React 19, TypeScript, Tailwind CSS v4 — Storefront, Customer Portal, Wholesale B2B, Affiliate & 3-Tier Referral (MLM) dashboards, Loyalty Cashback, and Admin Back Office with CMS Dashboard Theme Studio.
- **Backend (`http://localhost:4000`)**: NestJS 11 modular REST API (`/api/v1/*`, Swagger at `/api/docs`), Prisma 6 ORM (24 tables, 19 enums), Argon2id + `HttpOnly` JWT/Refresh cookies, RBAC, atomic inventory locking, combined Shop with Wallet waterfall, and strictly isolated per-program payouts.
- **Base Accounting Currency**: MAD (`Decimal(12, 2)`), with live EUR/USD FX conversion.

## Quick Start (Docker Desktop)
```bash
docker compose up -d --build
docker compose exec api npm run prisma:seed
```
- Storefront: `http://localhost:3000`
- API Health: `http://localhost:4000/api/health`
- Swagger Docs: `http://localhost:4000/api/docs`
