import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { AffiliateStatus, CommissionValueType, UserRole } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEmail,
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
} from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Nadia Benali' })
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @ApiPropertyOptional({ example: '+212 661 12 34 56' })
  @IsString()
  @IsOptional()
  @MaxLength(40)
  phone?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MinLength(6)
  currentPassword?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MinLength(6)
  @MaxLength(128)
  newPassword?: string;
}

export class CreateAddressDto {
  @ApiProperty({ example: 'Home' })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  label!: string;

  @ApiProperty({ example: 'Nadia Benali' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  fullName!: string;

  @ApiProperty({ example: '+212 661 12 34 56' })
  @IsString()
  @MinLength(5)
  @MaxLength(40)
  phone!: string;

  @ApiProperty({ example: 'Morocco' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  country!: string;

  @ApiProperty({ example: 'Casablanca' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  city!: string;

  @ApiProperty({ example: '12 Boulevard Anfa' })
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  line1!: string;

  @ApiPropertyOptional({ example: 'Apt 4B' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  line2?: string;

  @ApiProperty({ example: '20000' })
  @IsString()
  @MinLength(2)
  @MaxLength(24)
  postalCode!: string;
}

export class UpdateAddressDto extends PartialType(CreateAddressDto) {}

export class UpsertPayoutPreferenceDto {
  @ApiProperty({ enum: ['paypal', 'wire_transfer', 'custom'] })
  @IsIn(['paypal', 'wire_transfer', 'custom'])
  method!: 'paypal' | 'wire_transfer' | 'custom';

  @ApiPropertyOptional({ example: 'partner@paypal.com' })
  @IsEmail()
  @IsOptional()
  paypalEmail?: string;

  @ApiPropertyOptional({ example: 'Attijariwafa Bank' })
  @IsString()
  @IsOptional()
  @MaxLength(120)
  bankName?: string;

  @ApiPropertyOptional({ example: 'Nadia Benali' })
  @IsString()
  @IsOptional()
  @MaxLength(160)
  accountHolder?: string;

  @ApiPropertyOptional({ example: 'MA64011519000001205000534921' })
  @IsString()
  @IsOptional()
  @MaxLength(64)
  ibanOrRib?: string;

  @ApiPropertyOptional({ example: 'BCMAMAMC' })
  @IsString()
  @IsOptional()
  @MaxLength(24)
  swiftCode?: string;

  @ApiPropertyOptional({ example: 'CashPlus' })
  @IsString()
  @IsOptional()
  @MaxLength(80)
  customMethodName?: string;

  @ApiPropertyOptional({ example: 'CIN AB123456 — Casablanca' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  customDetails?: string;
}

export class AdminCustomerQueryDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsEnum(UserRole)
  @IsOptional()
  role?: UserRole;

  @ApiPropertyOptional({ enum: ['active', 'suspended'] })
  @IsIn(['active', 'suspended'])
  @IsOptional()
  status?: 'active' | 'suspended';

  @ApiPropertyOptional({ enum: AffiliateStatus })
  @IsEnum(AffiliateStatus)
  @IsOptional()
  affiliateStatus?: AffiliateStatus;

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

export class AdminCreateCustomerDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @ApiProperty()
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(40)
  phone?: string;

  @ApiProperty({ minLength: 6 })
  @IsString()
  @MinLength(6)
  @MaxLength(128)
  password!: string;

  @ApiPropertyOptional({ enum: UserRole, default: UserRole.customer })
  @IsEnum(UserRole)
  @IsOptional()
  role?: UserRole;

  @ApiPropertyOptional({ enum: ['active', 'suspended'], default: 'active' })
  @IsIn(['active', 'suspended'])
  @IsOptional()
  status?: 'active' | 'suspended';

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(40)
  referralCode?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  sponsorId?: string | null;

  @ApiPropertyOptional({ enum: AffiliateStatus, default: AffiliateStatus.none })
  @IsEnum(AffiliateStatus)
  @IsOptional()
  affiliateStatus?: AffiliateStatus;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  affiliateCommissionOverride?: number | null;

  @ApiPropertyOptional({ enum: CommissionValueType })
  @IsEnum(CommissionValueType)
  @IsOptional()
  affiliateCommissionType?: CommissionValueType;
}

export class AdminUpdateCustomerDto {
  @ApiPropertyOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsEmail()
  @MaxLength(255)
  @IsOptional()
  email?: string;

  @ApiPropertyOptional()
  @IsString()
  @MaxLength(40)
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({ minLength: 6 })
  @IsString()
  @MinLength(6)
  @MaxLength(128)
  @IsOptional()
  password?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsEnum(UserRole)
  @IsOptional()
  role?: UserRole;

  @ApiPropertyOptional({ enum: ['active', 'suspended'] })
  @IsIn(['active', 'suspended'])
  @IsOptional()
  status?: 'active' | 'suspended';

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  sponsorId?: string | null;

  @ApiPropertyOptional({ enum: AffiliateStatus })
  @IsEnum(AffiliateStatus)
  @IsOptional()
  affiliateStatus?: AffiliateStatus;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  affiliateCommissionOverride?: number | null;

  @ApiPropertyOptional({ enum: CommissionValueType })
  @IsEnum(CommissionValueType)
  @IsOptional()
  affiliateCommissionType?: CommissionValueType;
}
