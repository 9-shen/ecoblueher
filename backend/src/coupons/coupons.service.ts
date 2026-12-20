import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CommissionValueType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCouponDto,
  UpdateCouponDto,
  ValidateCouponDto,
} from './dto/coupons.dto';

function roundMoney(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  async validateCoupon(
    dto: ValidateCouponDto,
    tx?: Prisma.TransactionClient,
  ): Promise<{
    code: string;
    type: CommissionValueType;
    value: number;
    discountAmount: number;
  }> {
    const db = tx ?? this.prisma;
    const code = dto.code.trim().toUpperCase();
    const coupon = await db.coupon.findUnique({ where: { code } });

    if (!coupon || !coupon.active) {
      throw new BadRequestException('Coupon code is invalid or inactive.');
    }

    if (coupon.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('This coupon code has expired.');
    }

    const minAmount = Number(coupon.minOrderAmount);
    if (dto.subtotal < minAmount) {
      throw new BadRequestException(
        `Minimum order subtotal of ${minAmount.toFixed(2)} MAD is required for coupon ${code}.`,
      );
    }

    const val = Number(coupon.value);
    const rawDiscount =
      coupon.type === CommissionValueType.percentage
        ? (dto.subtotal * Math.min(100, val)) / 100
        : val;
    const discountAmount = roundMoney(Math.min(dto.subtotal, Math.max(0, rawDiscount)));

    return {
      code: coupon.code,
      type: coupon.type,
      value: val,
      discountAmount,
    };
  }

  async listAdminCoupons() {
    return this.prisma.coupon.findMany({
      orderBy: { expiresAt: 'desc' },
    });
  }

  async createCoupon(dto: CreateCouponDto) {
    const code = dto.code.trim().toUpperCase();
    const exists = await this.prisma.coupon.findUnique({
      where: { code },
      select: { code: true },
    });
    if (exists) {
      throw new ConflictException(`Coupon "${code}" already exists.`);
    }

    return this.prisma.coupon.create({
      data: {
        code,
        type: dto.type,
        value: dto.value,
        minOrderAmount: dto.minOrderAmount ?? 0,
        active: dto.active ?? true,
        expiresAt: new Date(dto.expiresAt),
      },
    });
  }

  async updateCoupon(codeParam: string, dto: UpdateCouponDto) {
    const code = codeParam.trim().toUpperCase();
    const exists = await this.prisma.coupon.findUnique({
      where: { code },
      select: { code: true },
    });
    if (!exists) {
      throw new NotFoundException('Coupon not found.');
    }

    return this.prisma.coupon.update({
      where: { code },
      data: {
        ...(dto.type !== undefined && { type: dto.type }),
        ...(dto.value !== undefined && { value: dto.value }),
        ...(dto.minOrderAmount !== undefined && {
          minOrderAmount: dto.minOrderAmount,
        }),
        ...(dto.active !== undefined && { active: dto.active }),
        ...(dto.expiresAt !== undefined && { expiresAt: new Date(dto.expiresAt) }),
      },
    });
  }

  async deleteCoupon(codeParam: string) {
    const code = codeParam.trim().toUpperCase();
    const exists = await this.prisma.coupon.findUnique({
      where: { code },
      select: { code: true },
    });
    if (!exists) {
      throw new NotFoundException('Coupon not found.');
    }
    await this.prisma.coupon.delete({ where: { code } });
    return { deleted: true, code };
  }
}
