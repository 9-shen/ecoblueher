import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Public } from '../common/auth/public.decorator';
import { Roles } from '../common/auth/roles.decorator';
import { CouponsService } from './coupons.service';
import {
  CreateCouponDto,
  UpdateCouponDto,
  ValidateCouponDto,
} from './dto/coupons.dto';

@ApiTags('Coupons')
@Controller()
export class CouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Public()
  @Post('coupons/validate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate coupon code and compute MAD discount' })
  validate(@Body() dto: ValidateCouponDto) {
    return this.couponsService.validateCoupon(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager, UserRole.support)
  @ApiBearerAuth()
  @Get('admin/coupons')
  @ApiOperation({ summary: 'List all coupons (Admin)' })
  listAdmin() {
    return this.couponsService.listAdminCoupons();
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Post('admin/coupons')
  @ApiOperation({ summary: 'Create a discount coupon (Admin)' })
  create(@Body() dto: CreateCouponDto) {
    return this.couponsService.createCoupon(dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Patch('admin/coupons/:code')
  @ApiOperation({ summary: 'Update a discount coupon (Admin)' })
  update(@Param('code') code: string, @Body() dto: UpdateCouponDto) {
    return this.couponsService.updateCoupon(code, dto);
  }

  @Roles(UserRole.super_admin, UserRole.manager)
  @ApiBearerAuth()
  @Delete('admin/coupons/:code')
  @ApiOperation({ summary: 'Delete a discount coupon (Admin)' })
  remove(@Param('code') code: string) {
    return this.couponsService.deleteCoupon(code);
  }
}
