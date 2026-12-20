import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyCode, OrderStatus, PaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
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

export class CheckoutItemDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  productId!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  variationId?: string;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;
}

export class ShippingAddressInputDto {
  @ApiProperty({ example: 'Nadia Benali' })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ example: '+212 661 00 00 00' })
  @IsString()
  @MinLength(5)
  phone!: string;

  @ApiProperty({ example: 'Morocco' })
  @IsString()
  @MinLength(2)
  country!: string;

  @ApiProperty({ example: 'Casablanca' })
  @IsString()
  @MinLength(2)
  city!: string;

  @ApiProperty({ example: '12 Boulevard Anfa' })
  @IsString()
  @MinLength(2)
  line1!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  line2?: string;

  @ApiProperty({ example: '20000' })
  @IsString()
  @MinLength(2)
  postalCode!: string;
}

export class PlaceOrderDto {
  @ApiPropertyOptional({ enum: ['retail', 'wholesale'], default: 'retail' })
  @IsIn(['retail', 'wholesale'])
  @IsOptional()
  orderType?: 'retail' | 'wholesale';

  @ApiProperty({ type: [CheckoutItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CheckoutItemDto)
  items!: CheckoutItemDto[];

  @ApiProperty({ example: 'Nadia Benali' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  customerName!: string;

  @ApiProperty({ example: 'nadia@ecoblueher.com' })
  @IsEmail()
  @MaxLength(255)
  customerEmail!: string;

  @ApiProperty({ example: '+212 661 00 00 00' })
  @IsString()
  @MinLength(5)
  @MaxLength(40)
  customerPhone!: string;

  @ApiProperty({ type: ShippingAddressInputDto })
  @ValidateNested()
  @Type(() => ShippingAddressInputDto)
  shippingAddress!: ShippingAddressInputDto;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.cod })
  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  useWalletBalance?: boolean;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(40)
  couponCode?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(40)
  affiliateCode?: string;

  @ApiPropertyOptional({ enum: CurrencyCode, default: CurrencyCode.MAD })
  @IsEnum(CurrencyCode)
  @IsOptional()
  currency?: CurrencyCode;
}

export class AdminOrderQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsEnum(OrderStatus)
  @IsOptional()
  status?: OrderStatus;

  @ApiPropertyOptional({ enum: ['retail', 'wholesale'] })
  @IsIn(['retail', 'wholesale'])
  @IsOptional()
  orderType?: 'retail' | 'wholesale';

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  search?: string;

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

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: OrderStatus })
  @IsEnum(OrderStatus)
  status!: OrderStatus;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(500)
  note?: string;
}

export class AddOrderNoteDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  text!: string;
}

export class AdminOrderItemEditDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  productId!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  variationId?: string | null;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  unitPrice?: number;
}

export class AdminEditOrderDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  customerName?: string;

  @ApiPropertyOptional()
  @IsEmail()
  @IsOptional()
  customerEmail?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  customerPhone?: string;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  shippingAddress?: Record<string, unknown>;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  discount?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  shipping?: number;

  @ApiPropertyOptional({ type: [AdminOrderItemEditDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AdminOrderItemEditDto)
  @IsOptional()
  items?: AdminOrderItemEditDto[];

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(500)
  note?: string;
}
