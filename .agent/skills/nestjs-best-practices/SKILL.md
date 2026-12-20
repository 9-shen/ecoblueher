---
name: nestjs-best-practices
description: >-
  Production-grade NestJS architecture, dependency injection, validation,
  security, error handling, performance, and testing patterns for EcoBlueHer's
  backend API. Use when scaffolding, implementing, or reviewing any NestJS
  module, controller, service, guard, interceptor, pipe, or test.
---

# NestJS Best Practices

Synthesized from community NestJS agent skill standards (`Kadajett/agent-nestjs-skills`, `nestjs/agent-skills`, `MattiaValerio/nest-skills`) tailored for EcoBlueHer.

## 1. Architecture & Module Design
- **Feature-First Modules**: Group code by domain (`orders/`, `catalog/`, `affiliate/`, `mlm/`, `payouts/`), never by technical type (`controllers/`, `services/`).
- **Minimal Exports**: A module should export only the public service(s) other modules need. Keep internal helpers and sub-services private.
- **Zero Circular Dependencies**: Never default to `forwardRef()`. Break cycles by:
  1. Extracting shared domain logic into a lower-level module (e.g., `WalletModule`), or
  2. Using `@nestjs/event-emitter` for decoupled cross-domain side effects (e.g., `order.delivered` -> approve commissions + credit cashback).
- **Thin Controllers, Fat Domain Services**: Controllers parse params/DTOs, apply guards, call one service method, and return a response DTO. No Prisma calls or business math in controllers.

## 2. Dependency Injection & Lifecycle
- **Constructor Injection Only**: Always inject dependencies via `constructor(private readonly service: SomeService)`. Avoid service locators (`ModuleRef.get()`) unless dynamically resolving strategy handlers.
- **Default Singleton Scope**: Keep providers `Scope.DEFAULT`. Avoid `Scope.REQUEST` on hot paths because it bubbles up the entire DI tree and hurts throughput.
- **Clean Shutdown**: Call `app.enableShutdownHooks()` in `main.ts` and implement `OnModuleDestroy` on DB/Redis/queue providers for zero-downtime Docker/Coolify deploys.

## 3. Validation, DTOs & Serialization
- **Global `ValidationPipe`**:
  ```ts
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  ```
- **Separate Request & Response DTOs**: Never reuse Prisma models or input DTOs as response shapes. Use `@nestjs/mapped-types` (`PartialType`, `PickType`, `OmitType`) for `Update*Dto`.
- **Explicit Transformations**: Validate query params (`page`, `limit`, `minPrice`) with `@Type(() => Number)` and `@IsInt()`, `@Min(1)`, `@Max(100)`. Always bound pagination limits.

## 4. Security & Auth
- **Deny by Default**: Register `JwtAuthGuard` globally via `APP_GUARD` and explicitly mark public storefront routes with `@Public()`.
- **RBAC Guard**: Pair `@Roles(UserRole.SUPER_ADMIN, UserRole.MANAGER)` with a `RolesGuard` checking `request.user.role`.
- **Helmet, CORS & Throttling**:
  - Enable `helmet()` in `main.ts`.
  - Configure strict CORS `origin` from validated `FRONTEND_URL` env var with `credentials: true`.
  - Apply `@nestjs/throttler` globally with tighter limits on `/auth/*`, `/checkout`, and `/payouts`.
- **Password Hashing**: Use Argon2id (or bcrypt >= 12 rounds). Never return `passwordHash` in any query or response.

## 5. Error Handling & Observability
- **Typed Domain Exceptions**: Throw NestJS `HttpException` subclasses (`NotFoundException`, `ConflictException`, `BadRequestException`, `ForbiddenException`, `UnprocessableEntityException`) — never raw `Error` or raw DB errors.
- **Global Exception Filter**: Standardize error JSON envelopes (`statusCode`, `error`, `message`, `path`, `timestamp`, `requestId`) and strip stack traces in production.
- **Structured Logging**: Log with correlation IDs and domain context (`orderId`, `userId`); redact `authorization`, `cookie`, `password`, and payment keys.

## 6. Testing Strategy
- **Unit Tests (`*.spec.ts`)**: Use `Test.createTestingModule()` with mocked dependencies (`PrismaService`, external gateways) to test service logic and edge cases.
- **E2E Tests (`test/*.e2e-spec.ts`)**: Use `supertest` against a real PostgreSQL test database (or Testcontainers) to verify auth guards, validation pipes, transactions, and HTTP status codes.

## Checklist Before Completing a NestJS Feature
1. Module boundaries clean, no `forwardRef` introduced.
2. All request payloads validated via DTOs with `class-validator` + Swagger `@ApiProperty`.
3. Public vs authenticated vs RBAC role decorators explicitly declared.
4. Multi-step DB writes wrapped in `prisma.$transaction`.
5. Unit tests pass (`npm run test`) and TypeScript compiles cleanly (`npm run build`).
