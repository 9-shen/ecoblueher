import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Moroccan Ceramics' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @ApiPropertyOptional({ example: 'moroccan-ceramics' })
  @IsString()
  @IsOptional()
  @MaxLength(160)
  slug?: string;

  @ApiPropertyOptional({ example: null })
  @IsString()
  @IsOptional()
  parentId?: string | null;

  @ApiPropertyOptional({ example: 'Handcrafted Fes and Safi ceramics.' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  featuredImage?: string | null;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(160)
  metaTitle?: string | null;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(320)
  metaDescription?: string | null;

  @ApiPropertyOptional({ default: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  sortOrder?: number;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  visible?: boolean;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}
