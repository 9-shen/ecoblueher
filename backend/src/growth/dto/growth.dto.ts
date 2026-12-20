import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CommissionStatus, CommissionValueType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CreateAffiliateLinkDto {
  @ApiProperty({ enum: ['home', 'category', 'product'] })
  @IsIn(['home', 'category', 'product'])
  targetType!: 'home' | 'category' | 'product';

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  targetId?: string;

  @ApiProperty({ example: 'Storefront Home' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  targetLabel!: string;

  @ApiProperty({ example: 'http://localhost:3000/shop?ref=ECO-ADMIN' })
  @IsString()
  @MinLength(1)
  url!: string;
}

export class MlmLevelInputDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  level!: number;

  @ApiProperty({ enum: CommissionValueType })
  @IsEnum(CommissionValueType)
  type!: CommissionValueType;

  @ApiProperty({ example: 5 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  value!: number;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  active?: boolean;
}

export class UpdateMlmLevelsDto {
  @ApiProperty({ type: [MlmLevelInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MlmLevelInputDto)
  levels!: MlmLevelInputDto[];
}

export class UpsertCategoryMlmRuleDto {
  @ApiProperty({ example: '__wholesale__' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  scopeKey!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  categoryId?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  enabled?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  minOrderAmount?: number;

  @ApiProperty({ type: [MlmLevelInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MlmLevelInputDto)
  levels!: MlmLevelInputDto[];
}

export class AdminCommissionQueryDto {
  @ApiPropertyOptional({ enum: ['affiliate', 'mlm'] })
  @IsIn(['affiliate', 'mlm'])
  @IsOptional()
  source?: 'affiliate' | 'mlm';

  @ApiPropertyOptional({ enum: CommissionStatus })
  @IsEnum(CommissionStatus)
  @IsOptional()
  status?: CommissionStatus;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  beneficiaryId?: string;

  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  pageSize: number = 20;
}
