import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PayoutMethod,
  PayoutSource,
  PayoutStatus,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class RequestPayoutDto {
  @ApiProperty({ enum: PayoutSource })
  @IsEnum(PayoutSource)
  source!: PayoutSource;

  @ApiProperty({ example: 200 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount!: number;

  @ApiProperty({ enum: PayoutMethod })
  @IsEnum(PayoutMethod)
  method!: PayoutMethod;

  @ApiProperty({ example: 'PayPal: partner@example.com' })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  accountDetails!: string;
}

export class AdminPayoutQueryDto {
  @ApiPropertyOptional({ enum: PayoutSource })
  @IsEnum(PayoutSource)
  @IsOptional()
  source?: PayoutSource;

  @ApiPropertyOptional({ enum: PayoutStatus })
  @IsEnum(PayoutStatus)
  @IsOptional()
  status?: PayoutStatus;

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

export class UpdatePayoutStatusDto {
  @ApiProperty({ enum: PayoutStatus })
  @IsEnum(PayoutStatus)
  status!: PayoutStatus;
}

export class UpdatePaymentGatewayDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  enabled?: boolean;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  fee?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  sandboxMode?: boolean;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  minAmount?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  maxAmount?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  details?: string | null;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  publicKey?: string | null;
}

export class PaymentWebhookDto {
  @ApiProperty({ example: 'ord-12345' })
  @IsString()
  @MinLength(1)
  orderId!: string;

  @ApiProperty({ example: 'TXN-987654' })
  @IsString()
  @MinLength(1)
  transactionId!: string;

  @ApiProperty({ example: 'paid' })
  @IsString()
  @MinLength(1)
  event!: string;
}
