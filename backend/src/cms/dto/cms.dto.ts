import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { HomepageBlockType, StorefrontDisplayMode } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateHeroSlideDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @ApiProperty()
  @IsString()
  subtitle!: string;

  @ApiProperty({ example: 'Explore Collection' })
  @IsString()
  @MaxLength(80)
  buttonText!: string;

  @ApiProperty({ example: '/shop' })
  @IsString()
  @MaxLength(255)
  buttonLink!: string;

  @ApiProperty()
  @IsString()
  image!: string;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  active?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  sortOrder?: number;
}

export class UpdateHeroSlideDto extends PartialType(CreateHeroSlideDto) {}

export class BulkHeroSlideItemDto extends CreateHeroSlideDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  id?: string;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  order?: number;
}

export class ReplaceHeroSlidesDto {
  @ApiProperty({ type: [BulkHeroSlideItemDto] })
  @IsArray()
  @Type(() => BulkHeroSlideItemDto)
  slides!: BulkHeroSlideItemDto[];
}

export class CreateHomepageBlockDto {
  @ApiProperty({ enum: HomepageBlockType })
  @IsEnum(HomepageBlockType)
  type!: HomepageBlockType;

  @ApiProperty()
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  subtitle?: string;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  active?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  sortOrder?: number;

  @ApiPropertyOptional({ default: 6 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  @IsOptional()
  itemCount?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  categoryId?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  categoryIds?: string[];

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(80)
  ctaLabel?: string | null;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(255)
  ctaHref?: string | null;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  flashEndsAt?: string | null;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(80)
  flashBadgeText?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  flashProductIds?: string[];

  @ApiPropertyOptional({ enum: StorefrontDisplayMode })
  @IsEnum(StorefrontDisplayMode)
  @IsOptional()
  displayMode?: StorefrontDisplayMode | null;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @Min(3)
  @Max(6)
  @IsOptional()
  columns?: number | null;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(24)
  accentColor?: string | null;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(24)
  backgroundColor?: string | null;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(32)
  cardStyle?: string | null;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  showStockBar?: boolean | null;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  showBuyNow?: boolean | null;
}

export class UpdateHomepageBlockDto extends PartialType(CreateHomepageBlockDto) {}

export class BulkHomepageBlockItemDto extends CreateHomepageBlockDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  id?: string;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  order?: number;
}

export class ReplaceHomepageBlocksDto {
  @ApiProperty({ type: [BulkHomepageBlockItemDto] })
  @IsArray()
  @Type(() => BulkHomepageBlockItemDto)
  blocks!: BulkHomepageBlockItemDto[];
}

export class UpsertCmsPageDto {
  @ApiProperty({ example: 'about' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  slug!: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  excerpt?: string;

  @ApiProperty()
  @IsString()
  content!: string;
}

export class SubmitContactMessageDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @ApiProperty()
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  subject!: string;

  @ApiProperty()
  @IsString()
  @MinLength(5)
  @MaxLength(4000)
  message!: string;
}

export class UpdateContactMessageStatusDto {
  @ApiProperty({ enum: ['new', 'read', 'replied'] })
  @IsIn(['new', 'read', 'replied'])
  status!: 'new' | 'read' | 'replied';
}
