---
name: nextjs-nestjs-integration
description: >-
  Full-stack integration patterns between Next.js 15 (App Router, React 19)
  frontend and NestJS backend. Use when migrating EcoBlueHer features from
  localStorage (lib/store.tsx) to NestJS REST endpoints, configuring auth
  cookies/JWT, designing shared DTO contracts, or optimizing RSC caching.
---

# Next.js 15 ↔ NestJS Full-Stack Integration Skill

## 1. API Client & Shared Contracts
- Maintain shared TypeScript interfaces and enums in `lib/types.ts` (or `packages/shared` if structured as a monorepo) so Next.js and NestJS never drift.
- Centralize all backend HTTP calls in a typed client (`lib/api-client.ts`) with:
  - Base URL resolution: server-side `API_INTERNAL_URL` (e.g., Docker service URL `http://api:4000/api/v1`) vs client-side `NEXT_PUBLIC_API_URL`.
  - Automatic JSON parsing, error normalization (`ApiError` with `statusCode`, `message`, `details`), and `credentials: 'include'` for `HttpOnly` cookie sessions.

## 2. Authentication Flow (Next.js ↔ NestJS)
- **Login/Register**: Frontend posts to NestJS `/api/v1/auth/login` (or via Next.js BFF route handler); NestJS sets `HttpOnly`, `Secure`, `SameSite=Lax` access & refresh cookies.
- **Server Components (RSC)**: Read incoming request cookies via `await cookies()` from `next/headers` and forward the `Cookie` header to NestJS when fetching `/account/*` or `/admin/*` data.
- **Route Protection (`middleware.ts`)**: Verify session presence/role for `/account/*` and `/admin/*` redirects at the edge, while NestJS guards remain the authoritative security enforcement layer.
- **Token Refresh**: Handle `401 Unauthorized` gracefully by calling `/api/v1/auth/refresh` once before redirecting to `/login`.

## 3. Caching & Revalidation Strategy
- **Public Catalog & CMS (`/`, `/shop`, `/categories`, `/product/[slug]`)**: Fetch in Server Components with `next: { revalidate: 60, tags: ['catalog', 'cms'] }`. Trigger on-demand revalidation (`revalidateTag`) when Admin updates products, categories, or CMS blocks.
- **Dynamic User/Admin Data (`/checkout`, `/account/*`, `/admin/*`)**: Always use `cache: 'no-store'` to guarantee fresh stock counts, wallet balances, and order statuses.
- **Server-Side Pagination**: Preserve the existing pattern in `app/api/shop/products/route.ts` and `app/api/admin/*/query/route.ts` by forwarding query params (`page`, `pageSize`, `search`, `category`, `sort`, attribute facets) directly to NestJS paginated endpoints.

## 4. Incremental Migration Playbook (from `lib/store.tsx`)
Migrate one domain slice at a time without breaking the storefront or admin UI:
1. **Auth & Users** (`/api/v1/auth/*`, `/api/v1/users/*`) — replace `localStorage` auth and plaintext passwords.
2. **Catalog & Variants** (`/api/v1/categories`, `/api/v1/products`, `/api/v1/shop/products`) — replace seeded products and `/api/shop/products`.
3. **Cart & Orders** (`/api/v1/orders`, `/api/v1/coupons`, `/api/v1/admin/orders/:id`) — move checkout, atomic stock deduction, and admin order editing to NestJS.
4. **Growth & Finance** (`/api/v1/affiliate`, `/api/v1/mlm`, `/api/v1/wallet`, `/api/v1/payouts`) — move commission ledger, cashback, and per-program payouts to NestJS transactions.
5. **CMS, Settings & FX** (`/api/v1/cms`, `/api/v1/settings`, `/api/v1/exchange-rates`) — move storefront theme, mega menu, slides, and FX caching to NestJS.
