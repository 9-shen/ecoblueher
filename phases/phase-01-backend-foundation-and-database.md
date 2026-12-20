# Phase 1 — Backend Foundation, Docker Stack & Database Schema

**Status**: `done`  
**Completed**: 2026-12-20  
**Goal**: Stand up the NestJS backend alongside Next.js in Docker Desktop, backed by PostgreSQL 16 + Redis and a validated, migrated `prisma/schema.prisma` covering all 24 tables and 19 enums from Dev Space.

---

## Backend Tasks (NestJS + Prisma + PostgreSQL)
- [x] Scaffold NestJS 11 application in `backend/` with TypeScript strict mode (`esModuleInterop: true`).
- [x] Configure core NestJS bootstrap (`backend/src/main.ts`):
  - Global prefix `/api/v1` (excluding `GET /api/health` for Docker/Coolify healthchecks)
  - Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`
  - `helmet()`, `cookie-parser`, strict CORS (`credentials: true`, `FRONTEND_URL`), `@nestjs/throttler`
  - Global `PrismaExceptionFilter` (`P2002` -> 409, `P2025` -> 404, `P2003` -> 400, `P2034` -> 409)
  - Swagger/OpenAPI at `/api/docs`
  - `app.enableShutdownHooks()`
- [x] Create `@Global() PrismaModule` + `PrismaService` (`OnModuleInit`, `OnModuleDestroy`).
- [x] Generate & refine `backend/prisma/schema.prisma` from `lib/dev-schema.ts` with all 4 Dev Space fixes:
  1. Added inverse relation fields and named `@relation("...")` for self-joins (`UserSponsor`, `CategoryHierarchy`) and multi-FK models (`OrderCustomer`, `OrderAffiliate`).
  2. Added `@@index([...])` directives matching `SCHEMA_TABLES[].indexes`.
  3. Added enum/string `@default(...)` values (`order_type`, `status`, `role`, etc.).
  4. Used `password_hash` (`Argon2id`) on `users`.
  5. Enforced `@db.Decimal(12, 2)` on all MAD monetary columns.
- [x] Ran `npx prisma validate` and `npx prisma migrate dev --name init` (`backend/prisma/migrations/20261220132715_init/`).
- [x] Created and ran idempotent `backend/prisma/seed.ts` (store settings, 5 payment gateways, `cat-default`, 3 MLM levels, Argon2id super admin `admin@ecoblueher.com`).
- [x] Added multi-stage `backend/Dockerfile` for NestJS backend.

## Frontend Tasks (Next.js 15)
- [x] Added `NEXT_PUBLIC_API_URL` and `API_INTERNAL_URL` to `.env.example` and `docker-compose.yml`.
- [x] Scaffolded typed base HTTP client (`lib/api-client.ts`) with error normalization and `credentials: 'include'`.
- [x] Excluded `backend/` in root `tsconfig.json` and `.dockerignore` so Next.js builds remain fast and isolated.

## Docker Desktop / Infrastructure Tasks
- [x] Extended [docker-compose.yml](../docker-compose.yml) with `postgres` (`:5432`), `redis` (`:6379`), `api` (`:4000`), and `web` (`:3000`).

## Verification Gate
- [x] `npx prisma validate` and `npx prisma migrate dev --name init` passed cleanly.
- [x] `docker compose up -d --build` started `web` (`:3000`), `api` (`:4000`), `postgres`, and `redis` — all **healthy**.
- [x] `GET http://localhost:4000/api/health` returned `{"status":"ok","service":"ecoblueher-api","database":"connected"}` and `http://localhost:4000/api/docs` returned `HTTP 200`.
- [x] Updated `.agent/memory/MEMORY.md` and `phases/README.md`.
