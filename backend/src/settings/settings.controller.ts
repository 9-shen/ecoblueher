import { readFileSync } from 'node:fs';
import { join } from 'node:path';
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
  TestSupabaseConnectionDto,
  UpdateStoreSettingsDto,
} from './dto/settings.dto';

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

  private async runConnectionDiagnostic(dto: TestSupabaseConnectionDto) {
    // 1. Check direct PostgreSQL / Prisma connection
    let databaseConnected = false;
    let dbLatencyMs: number | null = null;
    try {
      const t0 = Date.now();
      await this.prisma.$queryRaw`SELECT 1`;
      dbLatencyMs = Date.now() - t0;
      databaseConnected = true;
    } catch {
      databaseConnected = false;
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
