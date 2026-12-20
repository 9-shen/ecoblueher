---
name: nestjs-prisma-postgres
description: >-
  NestJS + Prisma ORM + PostgreSQL patterns for EcoBlueHer's 24-table e-commerce
  schema. Use when designing schema.prisma, writing PrismaService queries,
  managing interactive transactions, preventing N+1 queries, handling money in
  MAD, or mapping Prisma errors to HTTP exceptions.
---

# NestJS + Prisma + PostgreSQL Skill

## 1. `PrismaService` Singleton Pattern
Create a global `PrismaModule` exporting a single `PrismaService`:

```ts
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
```

## 2. Schema Mapping (`lib/dev-schema.ts` -> `schema.prisma`)
- `lib/dev-schema.ts` already defines all **24 tables**, **19 enums**, indexes, and `prismaType` mappings across 6 domains (`identity`, `catalog`, `orders`, `growth`, `finance`, `cms`).
- Use `Decimal(12, 2)` (`@db.Decimal(12, 2)`) for all MAD monetary columns (`price`, `subtotal`, `walletBalance`, `commissionAmount`, `payoutAmount`). Never use floating-point `Float` for financial ledgers.
- Map snake_case DB columns with `@map("column_name")` and tables with `@@map("table_name")` while keeping camelCase in TypeScript.
- Index all foreign keys, slug lookups, status filters, and composite query paths (`[userId, createdAt]`, `[orderId, status]`, `[categoryId, visible]`).

## 3. Interactive Transactions & Concurrency
Wrap all multi-table mutations in `prisma.$transaction`:

```ts
return this.prisma.$transaction(async (tx) => {
  // 1. Atomic conditional stock decrement (prevents overselling)
  const updated = await tx.productVariation.updateMany({
    where: { id: variationId, stockQty: { gte: qty }, enabled: true },
    data: { stockQty: { decrement: qty } },
  });
  if (updated.count === 0) {
    throw new ConflictException('Insufficient stock for selected variation');
  }
  // 2. Create order, items, wallet ledger, and commissions inside same tx
});
```

- Pass `tx: Prisma.TransactionClient` into helper service methods so domain operations compose cleanly inside a single transaction.
- Keep external HTTP calls (exchange rates, PayPal/YouCan Pay, emails) **outside** DB transactions to avoid holding locks.

## 4. Query Performance & N+1 Prevention
- **Never query inside loops**: Batch with `where: { id: { in: ids } }` or `include`/`select`.
- **Always use explicit `select`** on user queries so `passwordHash` is never fetched or serialized accidentally.
- **Paginate all list endpoints**: Use `take` + `skip` (or cursor pagination for large ledgers like `wallet_transactions` and `commission_records`) paired with `Promise.all([findMany, count])`.

## 5. Prisma Error Exception Filter
Map known `Prisma.PrismaClientKnownRequestError` codes in a global `ExceptionFilter`:
- `P2002` (Unique constraint failed) -> `409 Conflict`
- `P2025` (Record not found) -> `404 Not Found`
- `P2003` (Foreign key constraint failed) -> `400 Bad Request`
- `P2034` (Transaction write conflict/deadlock) -> retryable `409 Conflict`

## 6. Migration Discipline
- Never use `prisma db push` in production. Always generate versioned SQL migrations via `npx prisma migrate dev --name <descriptive_name>` and deploy with `npx prisma migrate deploy`.
- Keep `prisma/seed.ts` idempotent (`upsert`) and aligned with `lib/seed.ts`.
