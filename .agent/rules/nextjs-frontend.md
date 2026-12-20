---
description: Next.js 15 App Router, React 19, and Tailwind CSS v4 frontend rules for EcoBlueHer.
---

# Next.js Frontend Rules

## 1. App Router & Rendering Boundaries
- **Default to React Server Components (RSC)** for data fetching, SEO pages (`/`, `/shop`, `/categories`, `/product/[slug]`, `/about`, `/contact`), and initial layout hydration.
- Add `'use client'` **only** at leaf interactive components (forms, modals, cart drawer, variant swatch pickers, rich text editor, charts).
- Never import database clients, NestJS backend code, or server-only secrets into Client Components.

## 2. Data Fetching & NestJS API Integration
- Route all mutations and authenticated queries through a typed API client (`lib/api-client.ts`) targeting the NestJS backend (`API_BASE_URL` / `NEXT_PUBLIC_API_URL`), or through Next.js Route Handlers / Server Actions acting as a thin BFF proxy for `httpOnly` auth cookies.
- Always define explicit caching/revalidation strategies (`revalidate`, `cache: 'no-store'`, or `revalidateTag`) — never rely on implicit defaults for dynamic e-commerce stock, prices, or user wallets.
- When migrating screens off `lib/store.tsx` (`localStorage`), migrate domain-by-domain (Auth -> Catalog -> Orders -> Growth/Finance -> CMS) without breaking existing UI workflows.

## 3. UI, Styling & Components
- Use **Tailwind CSS v4** (`@tailwindcss/postcss`, `tw-animate-css`) with `clsx` + `tailwind-merge` (`cn()` in `lib/utils.ts`) and `class-variance-authority`.
- Use `SafeImage` (`components/SafeImage.tsx`) for all dynamic/CMS/product images so `isSafeNextImageSrc()` protects `<Image>` from invalid URLs.
- Respect `store_settings.storefront_theme` and `store_settings.shop_mega_menu` CMS configurations on storefront components.
- Support RTL/LTR readiness for `en`, `fr`, and `ar` (`LanguageCode`).

## 4. Product Detail & Catalog Invariants
- Key product detail inner state by `slug` + `?color=` query parameter so navigating between products never leaks prior variant selection.
- Light color swatches (luminance > 0.72) must keep slate borders and dark checkmarks for accessible contrast.
- Keep Retail cart (`daratlas_cart_v1`) and Wholesale B2B cart (`daratlas_wholesale_cart_v1`) strictly isolated.
