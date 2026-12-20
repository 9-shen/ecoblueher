import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AffiliateStatus, Prisma, UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import {
  SAFE_USER_DETAIL_SELECT,
  SAFE_USER_SELECT,
} from '../common/auth/user-select';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminCreateCustomerDto,
  AdminCustomerQueryDto,
  AdminUpdateCustomerDto,
  CreateAddressDto,
  UpdateAddressDto,
  UpdateProfileDto,
  UpsertPayoutPreferenceDto,
} from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================================================
  // Self-Service Profile, Addresses & Payout Preferences
  // ==========================================================================

  async updateMyProfile(userId: string, dto: UpdateProfileDto) {
    const data: Prisma.UserUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.phone !== undefined) data.phone = dto.phone.trim();

    if (dto.newPassword) {
      if (!dto.currentPassword) {
        throw new BadRequestException(
          'Current password is required to set a new password.',
        );
      }
      const existing = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { passwordHash: true },
      });
      if (!existing) throw new NotFoundException('User not found.');

      const valid = await argon2.verify(existing.passwordHash, dto.currentPassword);
      if (!valid) {
        throw new ForbiddenException('Current password is incorrect.');
      }
      data.passwordHash = await argon2.hash(dto.newPassword, {
        type: argon2.argon2id,
      });
    }

    return this.prisma.user.update({
      where: { id: userId },
      data,
      select: SAFE_USER_DETAIL_SELECT,
    });
  }

  async listMyAddresses(userId: string) {
    return this.prisma.userAddress.findMany({
      where: { userId },
      orderBy: { id: 'asc' },
    });
  }

  async createMyAddress(userId: string, dto: CreateAddressDto) {
    return this.prisma.userAddress.create({
      data: {
        id: `addr-${randomBytes(6).toString('hex')}`,
        userId,
        label: dto.label.trim(),
        fullName: dto.fullName.trim(),
        phone: dto.phone.trim(),
        country: dto.country.trim(),
        city: dto.city.trim(),
        line1: dto.line1.trim(),
        line2: dto.line2?.trim() || null,
        postalCode: dto.postalCode.trim(),
      },
    });
  }

  async updateMyAddress(userId: string, addressId: string, dto: UpdateAddressDto) {
    const existing = await this.prisma.userAddress.findFirst({
      where: { id: addressId, userId },
    });
    if (!existing) {
      throw new NotFoundException('Address not found.');
    }

    return this.prisma.userAddress.update({
      where: { id: addressId },
      data: {
        ...(dto.label !== undefined && { label: dto.label.trim() }),
        ...(dto.fullName !== undefined && { fullName: dto.fullName.trim() }),
        ...(dto.phone !== undefined && { phone: dto.phone.trim() }),
        ...(dto.country !== undefined && { country: dto.country.trim() }),
        ...(dto.city !== undefined && { city: dto.city.trim() }),
        ...(dto.line1 !== undefined && { line1: dto.line1.trim() }),
        ...(dto.line2 !== undefined && { line2: dto.line2?.trim() || null }),
        ...(dto.postalCode !== undefined && { postalCode: dto.postalCode.trim() }),
      },
    });
  }

  async deleteMyAddress(userId: string, addressId: string) {
    const existing = await this.prisma.userAddress.findFirst({
      where: { id: addressId, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Address not found.');
    }

    await this.prisma.userAddress.delete({ where: { id: addressId } });
    return { deleted: true, id: addressId };
  }

  async getMyPayoutPreference(userId: string) {
    return this.prisma.userPayoutPreference.findUnique({
      where: { userId },
    });
  }

  async upsertMyPayoutPreference(userId: string, dto: UpsertPayoutPreferenceDto) {
    this.validatePayoutPreferenceDto(dto);

    const payload = {
      method: dto.method,
      paypalEmail: dto.method === 'paypal' ? dto.paypalEmail!.trim().toLowerCase() : null,
      bankName: dto.method === 'wire_transfer' ? dto.bankName!.trim() : null,
      accountHolder: dto.method === 'wire_transfer' ? dto.accountHolder!.trim() : null,
      ibanOrRib: dto.method === 'wire_transfer' ? dto.ibanOrRib!.trim() : null,
      swiftCode:
        dto.method === 'wire_transfer' && dto.swiftCode
          ? dto.swiftCode.trim().toUpperCase()
          : null,
      customMethodName:
        dto.method === 'custom' ? dto.customMethodName!.trim() : null,
      customDetails: dto.method === 'custom' ? dto.customDetails!.trim() : null,
      updatedAt: new Date(),
    };

    return this.prisma.userPayoutPreference.upsert({
      where: { userId },
      update: payload,
      create: {
        id: `ppref-${randomBytes(6).toString('hex')}`,
        userId,
        ...payload,
      },
    });
  }

  // ==========================================================================
  // Admin Customer Management (Cycle-Safe Sponsor & Safe Downline Re-Link)
  // ==========================================================================

  async listAdminCustomers(query: AdminCustomerQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.UserWhereInput = {};

    if (query.role) where.role = query.role;
    if (query.status) where.status = query.status;
    if (query.affiliateStatus) where.affiliateStatus = query.affiliateStatus;

    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { referralCode: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          ...SAFE_USER_SELECT,
          sponsor: {
            select: { id: true, name: true, email: true, referralCode: true },
          },
          _count: {
            select: { orders: true, downlines: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getAdminCustomerById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        ...SAFE_USER_DETAIL_SELECT,
        _count: {
          select: { orders: true, downlines: true, commissions: true },
        },
      },
    });
    if (!user) {
      throw new NotFoundException('Customer not found.');
    }
    return user;
  }

  async adminCreateCustomer(dto: AdminCreateCustomerDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('A user with this email already exists.');
    }

    if (dto.sponsorId) {
      const sponsor = await this.prisma.user.findUnique({
        where: { id: dto.sponsorId },
        select: { id: true },
      });
      if (!sponsor) {
        throw new BadRequestException('Selected sponsor does not exist.');
      }
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    const referralCode =
      dto.referralCode?.trim().toUpperCase() ||
      `ECO-${randomBytes(4).toString('hex').toUpperCase()}`;

    return this.prisma.user.create({
      data: {
        id: `u-${randomBytes(6).toString('hex')}`,
        name: dto.name.trim(),
        email,
        passwordHash,
        phone: dto.phone?.trim() ?? '',
        role: dto.role ?? UserRole.customer,
        status: dto.status ?? 'active',
        referralCode,
        sponsorId: dto.sponsorId ?? null,
        affiliateStatus: dto.affiliateStatus ?? AffiliateStatus.none,
        affiliateCommissionOverride: dto.affiliateCommissionOverride ?? null,
        affiliateCommissionType: dto.affiliateCommissionType ?? 'percentage',
        walletBalance: 0,
        programBalances: { affiliate: 0, mlm: 0, cashback: 0 },
      },
      select: SAFE_USER_DETAIL_SELECT,
    });
  }

  async adminUpdateCustomer(
    id: string,
    actorId: string,
    dto: AdminUpdateCustomerDto,
  ) {
    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, status: true, sponsorId: true },
    });
    if (!target) {
      throw new NotFoundException('Customer not found.');
    }

    // Protect own account and last active Super Admin from suspension or demotion
    const isSuspending = dto.status === 'suspended' && target.status === 'active';
    const isDemotingSuperAdmin =
      target.role === UserRole.super_admin &&
      dto.role !== undefined &&
      dto.role !== UserRole.super_admin;

    if (isSuspending && target.id === actorId) {
      throw new BadRequestException('You cannot suspend your own signed-in account.');
    }

    if ((isSuspending || isDemotingSuperAdmin) && target.role === UserRole.super_admin) {
      const activeSuperAdmins = await this.prisma.user.count({
        where: { role: UserRole.super_admin, status: 'active' },
      });
      if (activeSuperAdmins <= 1) {
        throw new BadRequestException(
          'The last active Super Admin account cannot be suspended or demoted.',
        );
      }
    }

    // Cycle-safe sponsor check
    if (dto.sponsorId !== undefined && dto.sponsorId !== target.sponsorId) {
      if (dto.sponsorId) {
        const createsCycle = await this.wouldCreateSponsorCycle(id, dto.sponsorId);
        if (createsCycle) {
          throw new BadRequestException(
            'Sponsor assignment rejected: it would create a circular Referral Program chain.',
          );
        }
      }
    }

    const data: Prisma.UserUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.email !== undefined) data.email = dto.email.trim().toLowerCase();
    if (dto.phone !== undefined) data.phone = dto.phone.trim();
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.affiliateStatus !== undefined) data.affiliateStatus = dto.affiliateStatus;
    if (dto.affiliateCommissionOverride !== undefined) {
      data.affiliateCommissionOverride = dto.affiliateCommissionOverride;
    }
    if (dto.affiliateCommissionType !== undefined) {
      data.affiliateCommissionType = dto.affiliateCommissionType;
    }
    if (dto.sponsorId !== undefined) {
      data.sponsor = dto.sponsorId
        ? { connect: { id: dto.sponsorId } }
        : { disconnect: true };
    }
    if (dto.password) {
      data.passwordHash = await argon2.hash(dto.password, {
        type: argon2.argon2id,
      });
    }

    return this.prisma.user.update({
      where: { id },
      data,
      select: SAFE_USER_DETAIL_SELECT,
    });
  }

  /**
   * Safe transactional deletion:
   * - Blocks deleting own account or the last active super_admin.
   * - Re-links direct downlines to the deleted user's upline sponsor so the MLM tree stays intact.
   */
  async adminDeleteCustomer(id: string, actorId: string) {
    if (id === actorId) {
      throw new BadRequestException('You cannot delete your own signed-in account.');
    }

    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id },
        select: { id: true, role: true, status: true, sponsorId: true },
      });
      if (!target) {
        throw new NotFoundException('Customer not found.');
      }

      if (target.role === UserRole.super_admin && target.status === 'active') {
        const activeSuperAdmins = await tx.user.count({
          where: { role: UserRole.super_admin, status: 'active' },
        });
        if (activeSuperAdmins <= 1) {
          throw new BadRequestException(
            'The last active Super Admin account cannot be deleted.',
          );
        }
      }

      const relinked = await tx.user.updateMany({
        where: { sponsorId: target.id },
        data: { sponsorId: target.sponsorId },
      });

      await tx.user.delete({ where: { id: target.id } });

      return {
        deleted: true,
        id: target.id,
        relinkedDownlines: relinked.count,
      };
    });
  }

  async wouldCreateSponsorCycle(
    userId: string,
    candidateSponsorId: string,
  ): Promise<boolean> {
    if (candidateSponsorId === userId) return true;

    const visited = new Set<string>([userId]);
    let currentId: string | null = candidateSponsorId;

    while (currentId) {
      if (visited.has(currentId)) return true;
      visited.add(currentId);

      const node: { sponsorId: string | null } | null =
        await this.prisma.user.findUnique({
          where: { id: currentId },
          select: { sponsorId: true },
        });
      if (!node) {
        throw new BadRequestException('Selected sponsor does not exist.');
      }
      currentId = node.sponsorId;
    }

    return false;
  }

  private validatePayoutPreferenceDto(dto: UpsertPayoutPreferenceDto): void {
    if (dto.method === 'paypal') {
      if (!dto.paypalEmail?.trim()) {
        throw new BadRequestException('PayPal email is required for PayPal payouts.');
      }
      return;
    }

    if (dto.method === 'wire_transfer') {
      if (!dto.bankName?.trim() || !dto.accountHolder?.trim() || !dto.ibanOrRib?.trim()) {
        throw new BadRequestException(
          'Bank name, account holder, and IBAN/RIB are required for wire transfer.',
        );
      }
      return;
    }

    if (dto.method === 'custom') {
      if (!dto.customMethodName?.trim() || !dto.customDetails?.trim()) {
        throw new BadRequestException(
          'Custom method name and transfer details are required.',
        );
      }
    }
  }
}
