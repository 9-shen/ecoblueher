# Phase 2 — Authentication, RBAC & Users Management

**Status**: `done`  
**Completed**: 2026-12-20  
**Depends on**: Phase 1  
**Goal**: Replace prototype `localStorage` plaintext authentication with production Argon2id + `HttpOnly` JWT/Refresh Token auth, RBAC guards, and real customer/address/payout-preference persistence.

---

## Backend Tasks (NestJS)
- [x] Implemented `AuthModule` (`backend/src/auth/`):
  - `POST /api/v1/auth/register` (Argon2id password hash, unique `referralCode`, optional `?ref=` sponsor resolution, `HttpOnly` cookies).
  - `POST /api/v1/auth/login` (Argon2id verify, suspended account check, short-lived `access_token` + rotating `refresh_token` `HttpOnly` `SameSite=Lax` cookies).
  - `POST /api/v1/auth/refresh` (verifies & rotates both cookies).
  - `POST /api/v1/auth/logout` (clears both auth cookies).
  - `GET /api/v1/auth/me` (returns sanitized user via `SAFE_USER_DETAIL_SELECT` — never `passwordHash`).
- [x] Implemented global `JwtAuthGuard` (`APP_GUARD`), `@Public()` decorator, `@CurrentUser()` decorator, and global `RolesGuard` + `@Roles('super_admin', 'manager', 'support', 'customer')`.
- [x] Implemented `UsersModule` (`backend/src/users/`):
  - Customer self-service (`/api/v1/users/me`): profile/password update, `user_addresses` CRUD, `user_payout_preferences` upsert with method validation (`paypal`, `wire_transfer`, `custom`).
  - Admin customer management (`/api/v1/admin/customers`): paginated search/filter with upline info, detail view, create/edit customer.
  - Enforced cycle-safe sponsor reassignment (`wouldCreateSponsorCycle`) and last active `super_admin` protection.
  - Enforced transactional safe deletion (`adminDeleteCustomer`: re-links direct downlines to deleted user's upline).

## Frontend Tasks (Next.js 15)
- [x] Created typed auth API client (`lib/auth-api.ts`) and Server Component cookie-forwarding helper (`lib/server-api.ts`).
- [x] Connected `/login` and `/register` pages to NestJS `/api/v1/auth/*` and added `syncAuthenticatedUser` + backend cookie logout in `lib/store.tsx`.
- [x] Added Next.js `middleware.ts` guarding `/account/:path*` and `/admin/:path*` via `access_token` cookie (redirecting unauthenticated requests to `/login?next=...`).

## Verification Gate
- [x] Jest unit tests pass (`backend/src/users/users.service.spec.ts` — 6/6 tests: cycle detection, last super_admin protection, safe delete downline re-link, payout validation).
- [x] Live E2E checks against Docker Compose stack passed:
  - Unauthenticated `/api/v1/auth/me` -> `401`
  - Unauthenticated `/admin` -> `307` redirect to `/login?next=%2Fadmin`
  - Admin login -> `200`, `HttpOnly` cookies set, `leaksPasswordHash=False`
  - Customer register with sponsor `ECO-ADMIN` -> `201`, `sponsorId=u-admin`
  - Customer calling `/api/v1/admin/customers` -> `403 Forbidden`
  - Admin safe delete of test customer -> `200`, `deleted=True`
- [x] Updated `.agent/memory/MEMORY.md` and `phases/README.md`.
