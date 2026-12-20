---
description: NestJS backend architecture, DI, validation, Prisma, and API design rules for EcoBlueHer.
---

# NestJS Backend Rules

## 1. Feature-Based Modular Architecture
- Organize `apps/api/src/` by bounded domain modules matching `lib/dev-schema.ts`:
  - `auth/`, `users/`, `catalog/` (categories, products, variants), `orders/`, `coupons/`, `affiliate/`, `mlm/`, `cashback/`, `wallet/`, `payouts/`, `payments/`, `cms/`, `settings/`, `exchange-rates/`, `health/`.
- Shared infrastructure lives in `common/` (filters, guards, interceptors, decorators, pipes, pagination DTOs) and `prisma/` (`@Global() PrismaModule` + `PrismaService`).
- **Encapsulation**: Never export internal repositories/helpers from a feature module unless another module explicitly depends on that service contract. Avoid circular dependencies (`forwardRef` is a last resort — prefer domain events or a shared orchestrator service).

## 2. Controllers, Services & DTOs
- **Thin Controllers**: Controllers handle HTTP routing, DTO validation, auth/RBAC guards, and Swagger decorators only. Zero business logic or direct `PrismaService` calls in controllers.
- **Strict ValidationPipe**: Enable globally in `main.ts`:
  ```ts
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));
  ```
- **Explicit Response DTOs**: Never return raw Prisma models containing sensitive fields (`passwordHash`, internal tokens). Use explicit `select` clauses or serialized response DTOs.

## 3. Database & Prisma Discipline
- Use a single `PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy`.
- Wrap all multi-table mutations (checkout, stock deduction, admin order edit, commission approval/reversal, payout request/decline, wallet waterfall) in `prisma.$transaction(async (tx) => { ... })`.
- Prevent N+1 queries: never run Prisma queries inside `for`/`map` loops; use `include`/`select`, `in` filters, or batched queries.
- Map Prisma errors (`P2002` unique conflict -> `409 Conflict`, `P2025` record not found -> `404 Not Found`, `P2003` foreign key -> `400 Bad Request`) in a global `PrismaExceptionFilter`.

## 4. API Conventions & Observability
- Prefix routes with `/api/v1/...` (with `/api/health` exposed for Coolify Docker healthchecks).
- Document every endpoint with `@nestjs/swagger` (`@ApiTags`, `@ApiBearerAuth`, `@ApiOperation`, `@ApiResponse`).
- Use structured JSON logging (Pino / NestJS Logger) with correlation/request IDs and never log passwords, JWTs, or payment secrets.
- Enable `app.enableShutdownHooks()` for zero-downtime Docker/Coolify restarts.
