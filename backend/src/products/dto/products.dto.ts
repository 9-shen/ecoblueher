import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  AttributeDisplayType,
  CommissionValueType,
  ProductType,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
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
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ProductAttributeInputDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  id?: string;

  @ApiProperty({ example: 'Color' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @ApiProperty({ example: ['Terracotta', 'Atlas Teal'] })
  @IsArray()
  @IsString({ each: true })
  values!: string[];

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  usedForVariations?: boolean;

  @ApiPropertyOptional({ enum: AttributeDisplayType })
  @IsEnum(AttributeDisplayType)
  @IsOptional()
  displayType?: AttributeDisplayType;

  @ApiPropertyOptional({ example: { Terracotta: '#B85D3B' } })
  @IsObject()
  @IsOptional()
  swatches?: Record<string, string>;
}

export class ProductVariationInputDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  id?: string;

  @ApiProperty({ example: 'EBH-TUN-M-TERR' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  sku!: string;

  @ApiProperty({ example: { Color: 'Terracotta', Size: 'M' } })
  @IsObject()
  attributes!: Record<string, string>;

  @ApiProperty({ example: 450 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  regularPrice!: number;

  @ApiPropertyOptional({ example: 390 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  salePrice?: number | null;

  @ApiPropertyOptional({ example: 280 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  wholesalePrice?: number | null;

  @ApiProperty({ example: 15 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stockQty!: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  image?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  enabled?: boolean;
}

export class CreateProductDto {
  @ApiPropertyOptional({ enum: ProductType, default: ProductType.simple })
  @IsEnum(ProductType)
  @IsOptional()
  productType?: ProductType;

  @ApiProperty({ example: 'Atlas Linen Tunic' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ example: 'atlas-linen-tunic' })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  slug?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  shortDescription?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  longDescription?: string;

  @ApiProperty({ example: 'EBH-TUN-001' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  sku!: string;

  @ApiProperty({ example: 450 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  regularPrice!: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  salePrice?: number | null;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  wholesalePrice?: number | null;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  wholesaleMinQty?: number | null;

  @ApiPropertyOptional({ default: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  stockQty?: number;

  @ApiPropertyOptional({ default: 3 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  lowStockThreshold?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  featuredImage?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  galleryImages?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];

  @ApiPropertyOptional({ default: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  weightKg?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(80)
  dimensions?: string;

  @ApiPropertyOptional({ enum: ['draft', 'published', 'private'], default: 'published' })
  @IsIn(['draft', 'published', 'private'])
  @IsOptional()
  status?: 'draft' | 'published' | 'private';

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  affiliateCommissionOverride?: number | null;

  @ApiPropertyOptional({ enum: CommissionValueType, default: CommissionValueType.percentage })
  @IsEnum(CommissionValueType)
  @IsOptional()
  affiliateCommissionType?: CommissionValueType;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  mlmExcluded?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  featured?: boolean;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  categoryIds?: string[];

  @ApiPropertyOptional({ type: [ProductAttributeInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductAttributeInputDto)
  @IsOptional()
  attributes?: ProductAttributeInputDto[];

  @ApiPropertyOptional({ type: [ProductVariationInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductVariationInputDto)
  @IsOptional()
  variations?: ProductVariationInputDto[];
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}

export class ShopCatalogQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page: number = 1;

  @ApiPropertyOptional({ default: 12 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(48)
  @IsOptional()
  pageSize: number = 12;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(60)
  color?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(60)
  size?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ enum: ['featured', 'price_asc', 'price_desc', 'newest'], default: 'featured' })
  @IsIn(['featured', 'price_asc', 'price_desc', 'newest'])
  @IsOptional()
  sort: 'featured' | 'price_asc' | 'price_desc' | 'newest' = 'featured';

  @ApiPropertyOptional({ default: false })
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  @IsOptional()
  inStockOnly?: boolean;
}

export class AdminProductQueryDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ enum: ['draft', 'published', 'private'] })
  @IsIn(['draft', 'published', 'private'])
  @IsOptional()
  status?: 'draft' | 'published' | 'private';

  @ApiPropertyOptional({ enum: ProductType })
  @IsEnum(ProductType)
  @IsOptional()
  productType?: ProductType;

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

export class CsvProductRowDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  title!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  sku!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  regularPrice!: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  salePrice?: number | null;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  wholesalePrice?: number | null;

  @ApiPropertyOptional({ default: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  stockQty?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  categorySlug?: string;

  @ApiPropertyOptional({ enum: ['draft', 'published', 'private'] })
  @IsIn(['draft', 'published', 'private'])
  @IsOptional()
  status?: 'draft' | 'published' | 'private';
}

export class ImportProductsCsvDto {
  @ApiProperty({ type: [CsvProductRowDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CsvProductRowDto)
  rows!: CsvProductRowDto[];
}
