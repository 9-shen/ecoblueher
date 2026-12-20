# Phase 3 — Catalog, Variable Products & Storefront API

**Status**: `done`  
**Completed**: 2026-12-20  
**Depends on**: Phase 2  
**Goal**: Move categories, simple & variable products (Color × Size matrices, swatches, SKU stock), CSV import/export, and paginated `/shop` filtering to PostgreSQL/NestJS with RSC caching in Next.js.

---

## Backend Tasks (NestJS)
- [x] Implemented `CategoriesModule` (`backend/src/categories/`):
  - Public tree/list (`GET /api/v1/categories`, `GET /api/v1/categories/:slug`) with nested children and live product counts.
  - Admin CRUD (`GET/POST/PATCH/DELETE /api/v1/admin/categories`) with slug uniqueness, cycle-safe `parentId` check, SEO metadata, `cat-default` delete protection, child re-linking, and orphan product fallback to `cat-default` inside `prisma.$transaction`.
- [x] Implemented `ProductsModule` (`backend/src/products/`):
  - Admin CRUD for simple & variable products (`products`, `product_categories`, `product_attributes`, `product_variations`).
  - Ported Cartesian variation generation (`generateVariationCombinations`, capped at 64 combinations) preserving existing SKU/price/wholesale/stock/image/enabled overrides (`POST /api/v1/admin/products/:id/generate-variations`).
  - Automatic `computeNormalizedProductSummary()` syncing parent `stockQty`, `regularPrice`, and `salePrice` from enabled variations.
  - Server-side HTML XSS sanitization (`sanitizeRichHtml`) on product descriptions.
  - Transactional CSV batch upsert (`POST /api/v1/admin/products/import-csv`).
- [x] Implemented Public Storefront Catalog Query (`GET /api/v1/shop/products` & `GET /api/v1/products/:slug`):
  - Server-side search, nested category + descendant filtering, Color/Size attribute facets, in-stock toggle, deterministic sort (`featured`, `price_asc`, `price_desc`, `newest`), and bounded pagination.

## Frontend Tasks (Next.js 15)
- [x] Created typed catalog client (`lib/catalog-api.ts`) with RSC cache tags (`next: { revalidate: 60, tags: ['catalog'] }`).
- [x] Added authenticated on-demand revalidation endpoint (`POST /api/revalidate`) supporting `catalog`, `cms`, `settings`, and `product:<slug>` tags.

## Verification Gate
- [x] Jest unit tests pass (`backend/src/products/product-domain.util.spec.ts` + `users.service.spec.ts` — 10/10 passed).
- [x] Live Docker E2E checks passed: nested category creation, variable product with XSS stripping (`xssStripped=True`), Cartesian variation generation (`4` variations), public `/shop/products` parent-category + color facet filtering, CSV import, and `cat-default` delete protection (`400`).
- [x] Updated `.agent/memory/MEMORY.md` and `phases/README.md`.
