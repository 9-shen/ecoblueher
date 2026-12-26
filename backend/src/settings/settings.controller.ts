import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma, UserRole } from '@prisma/client';
import { Public } from '../common/auth/public.decorator';
import { Roles } from '../common/auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  RunDbActionDto,
  SyncToSupabaseDto,
  TestSupabaseConnectionDto,
  TriggerCoolifyDeployDto,
  UpdateStoreSettingsDto,
} from './dto/settings.dto';

const execFileAsync = promisify(execFile);

function sqlLiteral(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (val instanceof Date) return `'${val.toISOString()}'`;
  if (typeof val === 'object') {
    const json = JSON.stringify(val).replace(/'/g, "''");
    return `'${json}'::jsonb`;
  }
  return `'${String(val).replace(/'/g, "''")}'`;
}

@ApiTags('Store Settings')
@Controller()
export class SettingsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Get('settings/public')
  @ApiOperation({ summary: 'Get safe public storefront settings' })
  getPublic() {
    return this.prisma.storeSettings.findUnique({
      where: { id: 1 },
      select: {
        storeName: true,
        currency: true,
        vatRate: true,
        flatShippingFee: true,
        freeShippingThreshold: true,
        freeShippingByQtyEnabled: true,
        freeShippingMinQty: true,
        wholesaleMinOrderQty: true,
        guestCheckoutEnabled: true,
        maxImageUploadSizeMb: true,
        cashbackEnabled: true,
        cashbackType: true,
        cashbackValue: true,
        storefrontTheme: true,
        shopMegaMenu: true,
      },
    });
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Get('admin/settings')
  @ApiOperation({ summary: 'Get full singleton store settings (Admin)' })
  getAdmin() {
    return this.prisma.storeSettings.findUnique({ where: { id: 1 } });
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Patch('admin/settings')
  @ApiOperation({ summary: 'Update singleton store settings (Admin)' })
  updateAdmin(@Body() dto: UpdateStoreSettingsDto) {
    const { storefrontTheme, shopMegaMenu, ...rest } = dto;
    return this.prisma.storeSettings.update({
      where: { id: 1 },
      data: {
        ...rest,
        ...(storefrontTheme !== undefined && {
          storefrontTheme: storefrontTheme as Prisma.InputJsonValue,
        }),
        ...(shopMegaMenu !== undefined && {
          shopMegaMenu: shopMegaMenu as Prisma.InputJsonValue,
        }),
      },
    });
  }

  @Roles(UserRole.super_admin)
  @ApiBearerAuth()
  @Get('admin/settings/supabase-schema-sql')
  @ApiOperation({
    summary:
      'Return the exact production PostgreSQL migration SQL formatted for 1-click import into Self-Hosted Supabase (default postgres DB)',
  })
  getSupabaseSchemaSql() {
    const migrationPath = join(
      process.cwd(),
      'prisma',
      'migrations',
      '20261220132715_init',
      'migration.sql',
    );
    const rawSql = readFileSync(migrationPath, 'utf-8').trim();
    const sql = [
      '-- ============================================================================',
      '-- EcoBlueHer E-Commerce — Production PostgreSQL Schema for Self-Hosted Supabase',
      '-- Target Database : postgres (Supabase default) | Schema: public',
      '-- Tables: 24 | Enums: 19 | Source: Prisma migration 20261220132715_init',
      '-- How to Import:',
      '--   1. Open Supabase Studio -> SQL Editor -> New Query',
      '--   2. Paste this entire file (or upload ecoblueher-supabase-schema.sql)',
      '--   3. Click "Run" to create all 24 tables, 19 enums, indexes & foreign keys',
      '-- ============================================================================',
      '',
      'SET search_path TO public;',
      '',
      rawSql,
      '',
      "-- Refresh Supabase PostgREST schema cache so tables appear immediately",
      "NOTIFY pgrst, 'reload schema';",
      '',
    ].join('\n');

    return {
      filename: 'ecoblueher-supabase-schema.sql',
      database: 'postgres',
      schema: 'public',
      tablesCount: 24,
      enumsCount: 19,
      sql,
    };
  }

  @Roles(UserRole.super_admin)
  @ApiBearerAuth()
  @Get('admin/settings/supabase-status')
  @ApiOperation({
    summary: 'Inspect current PostgreSQL & Self-Hosted Supabase env connection status',
  })
  async getSupabaseStatus() {
    return this.runConnectionDiagnostic({});
  }

  @Roles(UserRole.super_admin)
  @ApiBearerAuth()
  @Post('admin/settings/test-supabase')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Test live connection to Self-Hosted Supabase (URL, Public/Anon Key, Service Role Secret) & PostgreSQL',
  })
  async testSupabaseConnection(@Body() dto: TestSupabaseConnectionDto) {
    return this.runConnectionDiagnostic(dto);
  }

  @Roles(UserRole.super_admin)
  @ApiBearerAuth()
  @Post('admin/settings/db-action')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Run allowlisted Prisma migration or seed command (Super Admin only)',
  })
  async runDbAction(@Body() dto: RunDbActionDto) {
    const t0 = Date.now();
    const isWin = process.platform === 'win32';
    const binExt = isWin ? '.cmd' : '';
    const prismaBin = join(process.cwd(), 'node_modules', '.bin', `prisma${binExt}`);
    const tsxBin = join(process.cwd(), 'node_modules', '.bin', `tsx${binExt}`);

    let cmd: string;
    let args: string[];
    if (dto.action === 'migrate') {
      cmd = prismaBin;
      args = ['migrate', 'deploy'];
    } else if (dto.action === 'seed_core') {
      cmd = tsxBin;
      args = ['prisma/seed.ts'];
    } else {
      cmd = tsxBin;
      args = ['prisma/seed-catalog.ts'];
    }

    try {
      const { stdout, stderr } = await execFileAsync(cmd, args, {
        cwd: process.cwd(),
        timeout: 60_000,
        env: { ...process.env, CHECKPOINT_DISABLE: '1' },
      });
      return {
        ok: true,
        action: dto.action,
        durationMs: Date.now() - t0,
        output: [stdout, stderr].filter(Boolean).join('\n').trim().slice(0, 4000),
      };
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      return {
        ok: false,
        action: dto.action,
        durationMs: Date.now() - t0,
        output: [e.stdout, e.stderr, e.message].filter(Boolean).join('\n').trim().slice(0, 4000),
      };
    }
  }

  @Roles(UserRole.super_admin)
  @ApiBearerAuth()
  @Post('admin/settings/sync-to-supabase')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Push live store catalog, settings, CMS, gateways & MLM tiers to Self-Hosted Supabase REST via Service Role key',
  })
  async syncToSupabase(@Body() dto: SyncToSupabaseDto) {
    const rawUrl = (
      dto.supabaseUrl?.trim() ||
      this.config.get<string>('SUPABASE_URL') ||
      ''
    ).replace(/\/$/, '');
    const serviceRoleKey =
      dto.supabaseServiceRoleKey?.trim() ||
      this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY') ||
      '';

    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      throw new BadRequestException(
        'A valid Supabase URL (http:// or https://) is required to sync.',
      );
    }
    if (!serviceRoleKey) {
      throw new BadRequestException(
        'Service Role Secret (SUPABASE_SERVICE_ROLE_KEY) is required to push rows to Supabase.',
      );
    }

    // Fetch live rows directly from PostgreSQL (snake_case columns for PostgREST)
    const tableQueries: Array<{ table: string; sql: string }> = [
      { table: 'store_settings', sql: 'SELECT * FROM "store_settings"' },
      { table: 'payment_gateways', sql: 'SELECT * FROM "payment_gateways"' },
      { table: 'mlm_levels', sql: 'SELECT * FROM "mlm_levels"' },
      { table: 'categories', sql: 'SELECT * FROM "categories" ORDER BY "parent_id" NULLS FIRST, "sort_order" ASC' },
      { table: 'products', sql: 'SELECT * FROM "products"' },
      { table: 'product_categories', sql: 'SELECT * FROM "product_categories"' },
      { table: 'product_attributes', sql: 'SELECT * FROM "product_attributes"' },
      { table: 'product_variations', sql: 'SELECT * FROM "product_variations"' },
      { table: 'coupons', sql: 'SELECT * FROM "coupons"' },
      { table: 'hero_slides', sql: 'SELECT * FROM "hero_slides"' },
      { table: 'homepage_blocks', sql: 'SELECT * FROM "homepage_blocks"' },
      { table: 'cms_pages', sql: 'SELECT * FROM "cms_pages"' },
    ];

    const results: Array<{
      table: string;
      rows: number;
      ok: boolean;
      status: number | null;
      error?: string;
    }> = [];

    for (const entry of tableQueries) {
      const rows = await this.prisma.$queryRawUnsafe<Record<string, unknown>[]>(
        entry.sql,
      );
      if (rows.length === 0) {
        results.push({ table: entry.table, rows: 0, ok: true, status: 200 });
        continue;
      }

      try {
        const res = await fetch(`${rawUrl}/rest/v1/${entry.table}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
            Prefer: 'resolution=merge-duplicates,return=minimal',
          },
          body: JSON.stringify(rows),
          signal: AbortSignal.timeout(15_000),
        });
        if (res.ok) {
          results.push({
            table: entry.table,
            rows: rows.length,
            ok: true,
            status: res.status,
          });
        } else {
          const text = (await res.text()).slice(0, 240);
          results.push({
            table: entry.table,
            rows: rows.length,
            ok: false,
            status: res.status,
            error: text || `HTTP ${res.status}`,
          });
        }
      } catch (err) {
        results.push({
          table: entry.table,
          rows: rows.length,
          ok: false,
          status: null,
          error: (err as Error).message,
        });
      }
    }

    const okCount = results.filter((r) => r.ok).length;
    const totalRows = results.reduce((sum, r) => sum + (r.ok ? r.rows : 0), 0);

    return {
      ok: okCount === results.length,
      syncedTables: okCount,
      totalTables: results.length,
      totalRows,
      results,
      message:
        okCount === results.length
          ? `Synced ${totalRows} rows across ${okCount}/${results.length} tables to ${rawUrl}.`
          : `Synced ${okCount}/${results.length} tables (${totalRows} rows). Check failed tables below.`,
    };
  }

  @Roles(UserRole.super_admin)
  @ApiBearerAuth()
  @Get('admin/settings/export-data-sql')
  @ApiOperation({
    summary: 'Export live catalog, settings, CMS, gateways & MLM tiers as PostgreSQL INSERT SQL for Supabase Studio',
  })
  async exportLiveDataSql() {
    const tables = [
      'store_settings',
      'payment_gateways',
      'mlm_levels',
      'categories',
      'products',
      'product_categories',
      'product_attributes',
      'product_variations',
      'coupons',
      'hero_slides',
      'homepage_blocks',
      'cms_pages',
    ];

    const lines: string[] = [
      '-- ============================================================================',
      '-- EcoBlueHer — Live Data Export SQL for Self-Hosted Supabase (Idempotent)',
      `-- Generated: ${new Date().toISOString()}`,
      '-- Paste into Supabase Studio -> SQL Editor -> Run (uses ON CONFLICT DO NOTHING)',
      '-- ============================================================================',
      'SET search_path TO public;',
      '',
    ];

    let totalRows = 0;
    for (const table of tables) {
      const orderClause =
        table === 'categories' ? ' ORDER BY "parent_id" NULLS FIRST, "sort_order" ASC' : '';
      const rows = await this.prisma.$queryRawUnsafe<Record<string, unknown>[]>(
        `SELECT * FROM "${table}"${orderClause}`,
      );
      if (rows.length === 0) continue;
      lines.push(`-- Table: ${table} (${rows.length} rows)`);
      for (const row of rows) {
        const cols = Object.keys(row);
        const colList = cols.map((c) => `"${c}"`).join(', ');
        const valList = cols.map((c) => sqlLiteral(row[c])).join(', ');
        lines.push(
          `INSERT INTO public."${table}" (${colList}) VALUES (${valList}) ON CONFLICT DO NOTHING;`,
        );
        totalRows += 1;
      }
      lines.push('');
    }
    lines.push("NOTIFY pgrst, 'reload schema';");

    return {
      filename: 'ecoblueher-live-data.sql',
      totalRows,
      sql: lines.join('\n'),
    };
  }

  @Roles(UserRole.super_admin)
  @ApiBearerAuth()
  @Post('admin/settings/trigger-coolify-deploy')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Trigger a Coolify Deploy Webhook on your Contabo VPS (Super Admin only)',
  })
  async triggerCoolifyDeploy(@Body() dto: TriggerCoolifyDeployDto) {
    const url = dto.webhookUrl?.trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      throw new BadRequestException('Please provide a valid Coolify webhook URL (https://...)');
    }

    try {
      const headers: Record<string, string> = {};
      if (dto.apiToken?.trim()) {
        headers.Authorization = `Bearer ${dto.apiToken.trim()}`;
      }
      const res = await fetch(url, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(10_000),
      });
      const text = (await res.text()).slice(0, 300);
      return {
        ok: res.ok,
        status: res.status,
        message: res.ok
          ? `Coolify deployment triggered (HTTP ${res.status}).`
          : `Coolify returned HTTP ${res.status}: ${text}`,
      };
    } catch (err) {
      return {
        ok: false,
        status: null,
        message: `Failed to reach Coolify webhook: ${(err as Error).message}`,
      };
    }
  }

  private async runConnectionDiagnostic(dto: TestSupabaseConnectionDto) {
    // 1. Check direct PostgreSQL / Prisma connection & live row counts
    let databaseConnected = false;
    let dbLatencyMs: number | null = null;
    let tableCounts: {
      users: number;
      categories: number;
      products: number;
      orders: number;
      commissions: number;
      homepageBlocks: number;
      heroSlides: number;
      coupons: number;
    } | null = null;

    try {
      const t0 = Date.now();
      await this.prisma.$queryRaw`SELECT 1`;
      dbLatencyMs = Date.now() - t0;
      databaseConnected = true;

      const [
        users,
        categories,
        products,
        orders,
        commissions,
        homepageBlocks,
        heroSlides,
        coupons,
      ] = await Promise.all([
        this.prisma.user.count(),
        this.prisma.category.count(),
        this.prisma.product.count(),
        this.prisma.order.count(),
        this.prisma.commissionRecord.count(),
        this.prisma.homepageBlock.count(),
        this.prisma.heroSlide.count(),
        this.prisma.coupon.count(),
      ]);
      tableCounts = {
        users,
        categories,
        products,
        orders,
        commissions,
        homepageBlocks,
        heroSlides,
        coupons,
      };
    } catch {
      databaseConnected = false;
    }

    const runtimeMode =
      this.config.get<string>('NODE_ENV') === 'production'
        ? 'production'
        : 'development';
    let dbSummary = 'PostgreSQL';
    try {
      const dbUrl = new URL(this.config.get<string>('DATABASE_URL', ''));
      dbSummary = `${dbUrl.hostname}:${dbUrl.port || '5432'}${dbUrl.pathname}`;
    } catch {
      // ignore unparseable URL
    }

    // 2. Resolve Supabase URL + keys (request body overrides env for live testing)
    const rawUrl = (
      dto.supabaseUrl?.trim() ||
      this.config.get<string>('SUPABASE_URL') ||
      ''
    ).replace(/\/$/, '');
    const anonKey =
      dto.supabaseAnonKey?.trim() ||
      this.config.get<string>('SUPABASE_ANON_KEY') ||
      '';
    const serviceRoleKey =
      dto.supabaseServiceRoleKey?.trim() ||
      this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY') ||
      '';

    const hasEnvUrl = Boolean(this.config.get<string>('SUPABASE_URL'));
    const hasEnvAnonKey = Boolean(this.config.get<string>('SUPABASE_ANON_KEY'));
    const hasEnvServiceRoleKey = Boolean(
      this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY'),
    );

    if (rawUrl && !/^https?:\/\//i.test(rawUrl)) {
      throw new BadRequestException(
        'Supabase URL must start with http:// or https://',
      );
    }

    let supabaseReachable = false;
    let supabaseHttpStatus: number | null = null;
    let supabaseLatencyMs: number | null = null;
    let serviceRoleVerified: boolean | null = null;
    let message = 'PostgreSQL is connected. Enter your Supabase URL and Anon Key to verify Self-Hosted Supabase.';

    if (rawUrl && anonKey) {
      try {
        const t0 = Date.now();
        const res = await fetch(`${rawUrl}/rest/v1/`, {
          method: 'GET',
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${anonKey}`,
          },
          signal: AbortSignal.timeout(5000),
        });
        supabaseLatencyMs = Date.now() - t0;
        supabaseHttpStatus = res.status;
        supabaseReachable = res.status >= 200 && res.status < 400;

        if (serviceRoleKey) {
          const srRes = await fetch(`${rawUrl}/rest/v1/`, {
            method: 'GET',
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`,
            },
            signal: AbortSignal.timeout(5000),
          });
          serviceRoleVerified = srRes.status >= 200 && srRes.status < 400;
        }

        message = supabaseReachable
          ? `Connected to Self-Hosted Supabase (${rawUrl}) in ${supabaseLatencyMs}ms.`
          : `Supabase responded with HTTP ${res.status}. Verify your Public / Anon Key and Kong gateway.`;
      } catch (err) {
        message = `Could not reach Supabase at ${rawUrl}: ${(err as Error).message}`;
      }
    }

    return {
      ok: databaseConnected && (!rawUrl || supabaseReachable),
      runtimeMode,
      dbSummary,
      tableCounts,
      databaseConnected,
      dbLatencyMs,
      supabaseUrl: rawUrl,
      supabaseConfigured: Boolean(rawUrl && anonKey),
      supabaseReachable,
      supabaseHttpStatus,
      supabaseLatencyMs,
      serviceRoleVerified,
      envStatus: {
        hasSupabaseUrl: hasEnvUrl,
        hasSupabaseAnonKey: hasEnvAnonKey,
        hasSupabaseServiceRoleKey: hasEnvServiceRoleKey,
      },
      message,
    };
  }
}
