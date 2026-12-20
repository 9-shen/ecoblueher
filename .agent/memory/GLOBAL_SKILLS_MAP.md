# Global Skills & External Skills Audit for EcoBlueHer

This file maps which **global skills** (`C:\Users\Nouaman\.gemini\config\skills\`) apply to EcoBlueHer, which gaps were filled locally in `.agent/skills/`, and which external community NestJS skill packs are available on GitHub.

## 1. Installed Global Skills to Leverage

### Frontend (Next.js 15 / React 19 / Tailwind v4)
- `nextjs-app-router-patterns` — App Router, Server Components, streaming, layouts.
- `nextjs-best-practices` — Data fetching, caching, routing, performance.
- `react-best-practices` — Vercel React/Next.js performance optimization rules.
- `frontend-developer` / `frontend-design` / `ui-ux-pro-max` — UI architecture & design polish.
- `tailwind-patterns` — Tailwind CSS v4 CSS-first configuration & tokens.
- `typescript-expert` — Strict typing, monorepo & type-level patterns.

### Backend, Architecture & Database
- `backend-dev-guidelines` — Service/controller/repository layering & Prisma access.
- `architecture-patterns` / `senior-architect` — Clean Architecture, DDD, modular boundaries.
- `api-design-principles` / `api-patterns` — REST conventions, pagination, versioning, responses.
- `database-design` / `postgres-best-practices` — Indexing, schema design, Postgres performance.
- `auth-implementation-patterns` / `api-security-best-practices` / `security-and-hardening` — JWT, RBAC, OWASP, rate limiting, input validation.

### Testing, Quality & Ops
- `test-driven-development` / `e2e-testing-patterns` / `test-fixing` — Unit & E2E verification.
- `lint-and-validate` / `verification-before-completion` / `code-review-checklist` — Quality gates.
- `docker-expert` / `deployment-procedures` / `ci-cd-and-automation` — Multi-stage Docker & Coolify deploys.
- `systematic-debugging` / `concise-planning` / `agent-memory-systems` — Debugging, planning, memory.

## 2. Gaps Identified & Filled Locally in `.agent/skills/`
No NestJS-specific or EcoBlueHer-specific skills existed in global skills. Added locally:
1. `.agent/skills/nestjs-best-practices/SKILL.md` — NestJS modules, DI, ValidationPipe, RBAC, exception filters, testing.
2. `.agent/skills/nestjs-prisma-postgres/SKILL.md` — `PrismaService`, interactive `$transaction`, N+1 prevention, `Decimal(12,2)` MAD money, Prisma error mapping.
3. `.agent/skills/nextjs-nestjs-integration/SKILL.md` — Shared contracts, `HttpOnly` cookie/JWT flow, RSC caching/revalidation, incremental migration from `lib/store.tsx`.
4. `.agent/skills/ecoblueher-domain-engine/SKILL.md` — EcoBlueHer's commission, MLM, cashback, wallet waterfall, wholesale, and variant rules.

## 3. External Community NestJS Skills (Web Research)
If you want to also install upstream community NestJS skill packs directly via CLI:
- **`Kadajett/agent-nestjs-skills`** (`nestjs-best-practices` — 40 rules across 10 categories):
  ```bash
  npx skills add Kadajett/agent-nestjs-skills --skill nestjs-best-practices
  ```
- **`nestjs/agent-skills`** (modules, auth, persistence, testing, production setup):
  `https://github.com/nestjs/agent-skills`
- **`MattiaValerio/nest-skills`** (incorrect/correct NestJS code examples):
  ```bash
  npx skills add MattiaValerio/nest-skills
  ```
