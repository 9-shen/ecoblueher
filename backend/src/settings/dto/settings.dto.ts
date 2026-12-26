import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  CommissionPolicy,
  CommissionValueType,
  CurrencyCode,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateStoreSettingsDto {
  @ApiPropertyOptional()
  @IsString()
  @MaxLength(120)
  @IsOptional()
  storeName?: string;

  @ApiPropertyOptional({ enum: CurrencyCode })
  @IsEnum(CurrencyCode)
  @IsOptional()
  currency?: CurrencyCode;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  vatRate?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  flatShippingFee?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  freeShippingThreshold?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  freeShippingByQtyEnabled?: boolean;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  freeShippingMinQty?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  wholesaleMinOrderQty?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  guestCheckoutEnabled?: boolean;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  @IsOptional()
  maxImageUploadSizeMb?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  affiliateEnabled?: boolean;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  affiliateCookieDays?: number;

  @ApiPropertyOptional({ enum: ['last_click', 'first_click'] })
  @IsIn(['last_click', 'first_click'])
  @IsOptional()
  affiliateAttributionModel?: 'last_click' | 'first_click';

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  affiliateBlockSelfReferral?: boolean;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  affiliateDefaultRate?: number;

  @ApiPropertyOptional({ enum: CommissionValueType })
  @IsEnum(CommissionValueType)
  @IsOptional()
  affiliateDefaultCommissionType?: CommissionValueType;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  affiliateHoldDays?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @IsOptional()
  affiliateMinPayout?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  affiliateAutoApprove?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  mlmEnabled?: boolean;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  mlmMinOrderAmount?: number;

  @ApiPropertyOptional({ enum: CommissionPolicy })
  @IsEnum(CommissionPolicy)
  @IsOptional()
  programPolicy?: CommissionPolicy;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  cashbackEnabled?: boolean;

  @ApiPropertyOptional({ enum: CommissionValueType })
  @IsEnum(CommissionValueType)
  @IsOptional()
  cashbackType?: CommissionValueType;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  cashbackValue?: number;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  storefrontTheme?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  shopMegaMenu?: Record<string, unknown>;
}

export class TestSupabaseConnectionDto {
  @ApiPropertyOptional({ example: 'https://supabase.yourdomain.com' })
  @IsString()
  @IsOptional()
  supabaseUrl?: string;

  @ApiPropertyOptional({ description: 'Supabase Public / Anon Key' })
  @IsString()
  @IsOptional()
  supabaseAnonKey?: string;

  @ApiPropertyOptional({ description: 'Supabase Service Role Secret (server-only, never echoed)' })
  @IsString()
  @IsOptional()
  supabaseServiceRoleKey?: string;
}

export class RunDbActionDto {
  @ApiPropertyOptional({ enum: ['migrate', 'seed_core', 'seed_catalog'] })
  @IsIn(['migrate', 'seed_core', 'seed_catalog'])
  action!: 'migrate' | 'seed_core' | 'seed_catalog';
}

export class SyncToSupabaseDto {
  @ApiPropertyOptional({ example: 'https://supa.ecoblueher.com' })
  @IsString()
  @IsOptional()
  supabaseUrl?: string;

  @ApiPropertyOptional({ description: 'Self-Hosted Supabase Service Role Secret (server-only)' })
  @IsString()
  @IsOptional()
  supabaseServiceRoleKey?: string;
}

export class TriggerCoolifyDeployDto {
  @ApiPropertyOptional({ example: 'https://coolify.yourdomain.com/api/v1/deploy?uuid=...' })
  @IsString()
  webhookUrl!: string;

  @ApiPropertyOptional({ description: 'Optional Coolify API Bearer token' })
  @IsString()
  @IsOptional()
  apiToken?: string;
}
