import { Injectable, NotFoundException } from '@nestjs/common';
import {
  CommissionStatus,
  CommissionValueType,
  PayoutSource,
  PayoutStatus,
  Prisma,
} from '@prisma/client';
import { randomBytes } from 'crypto';
import {
  normalizeProgramBalances,
  roundMoney,
} from '../orders/order-domain.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  calculateLoyaltyCashback,
  calculateOrderCommissions,
  type MlmLevelRule,
} from './commission-domain.util';
import {
  AdminCommissionQueryDto,
  CreateAffiliateLinkDto,
  UpdateMlmLevelsDto,
  UpsertCategoryMlmRuleDto,
} from './dto/growth.dto';

@Injectable()
export class GrowthService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================================================
  // Transactional Order Lifecycle Hooks (called by OrdersService inside $transaction)
  // ==========================================================================

  /**
   * Computes & persists pending Affiliate/MLM commission records and 2nd+ order cashback
   * right inside the order placement transaction.
   */
  async createPendingRewardsForOrder(
    tx: Prisma.TransactionClient,
    orderId: string,
  ): Promise<void> {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            product: {
              include: {
                productCategories: { select: { categoryId: true } },
              },
            },
          },
        },
        affiliate: {
          select: {
            id: true,
            affiliateCommissionOverride: true,
            affiliateCommissionType: true,
          },
        },
      },
    });
    if (!order) return;

    const settings = await tx.storeSettings.findUnique({ where: { id: 1 } });
    if (!settings) return;

    const [globalLevels, categoryRules, allCategories] = await Promise.all([
      tx.mlmLevel.findMany({ orderBy: { level: 'asc' } }),
      tx.categoryMlmRule.findMany({
        include: { category: { select: { name: true } } },
      }),
      tx.category.findMany({ select: { id: true, parentId: true } }),
    ]);

    const categoryParentMap: Record<string, string | null> = {};
    for (const c of allCategories) {
      categoryParentMap[c.id] = c.parentId ?? null;
    }

    const themeObj =
      settings.storefrontTheme && typeof settings.storefrontTheme === 'object'
        ? (settings.storefrontTheme as Record<string, unknown>)
        : {};
    const rawAffCatRules = Array.isArray(themeObj.affiliateCategoryRules)
      ? (themeObj.affiliateCategoryRules as Array<{
          categoryId?: string;
          enabled?: boolean;
          type?: string;
          value?: number;
        }>)
      : [];
    const categoryAffiliateRules = rawAffCatRules
      .filter((r) => typeof r.categoryId === 'string' && r.categoryId.trim())
      .map((r) => ({
        categoryId: r.categoryId!.trim(),
        enabled: r.enabled !== false,
        type:
          r.type === 'fixed'
            ? CommissionValueType.fixed
            : CommissionValueType.percentage,
        value: Math.max(0, Number(r.value) || 0),
      }));

    const sponsorChain = Array.isArray(order.sponsorChainSnapshot)
      ? (order.sponsorChainSnapshot as string[])
      : [];

    const calculated = calculateOrderCommissions({
      orderType: order.orderType === 'wholesale' ? 'wholesale' : 'retail',
      subtotal: Number(order.subtotal),
      discount: Number(order.discount),
      items: order.items.map((it) => ({
        productId: it.productId,
        quantity: it.quantity,
        unitPrice: Number(it.unitPrice),
        total: Number(it.total),
        categoryIds: it.product.productCategories.map((pc) => pc.categoryId),
        mlmExcluded: it.product.mlmExcluded,
        affiliateCommissionOverride:
          it.product.affiliateCommissionOverride != null
            ? Number(it.product.affiliateCommissionOverride)
            : null,
        affiliateCommissionType: it.product.affiliateCommissionType,
      })),
      affiliateId: order.affiliateId,
      affiliatePartnerOverride:
        order.affiliate?.affiliateCommissionOverride != null
          ? Number(order.affiliate.affiliateCommissionOverride)
          : null,
      affiliatePartnerType: order.affiliate?.affiliateCommissionType ?? null,
      sponsorChain,
      settings: {
        affiliateEnabled: settings.affiliateEnabled,
        affiliateDefaultRate: Number(settings.affiliateDefaultRate),
        affiliateDefaultCommissionType:
          settings.affiliateDefaultCommissionType ?? CommissionValueType.percentage,
        mlmEnabled: settings.mlmEnabled,
        mlmMinOrderAmount: Number(settings.mlmMinOrderAmount),
        programPolicy: settings.programPolicy,
      },
      globalMlmLevels: globalLevels.map((l) => ({
        level: l.level,
        type: l.type,
        value: Number(l.value),
        active: l.active,
      })),
      categoryAffiliateRules,
      categoryParentMap,
      categoryMlmRules: categoryRules.map((r) => ({
        scopeKey: r.scopeKey,
        categoryId: r.categoryId,
        categoryName: r.category?.name ?? null,
        enabled: r.enabled,
        minOrderAmount: Number(r.minOrderAmount),
        levels: Array.isArray(r.levels)
          ? (r.levels as unknown as MlmLevelRule[])
          : [],
      })),
    });

    if (calculated.length > 0) {
      const beneficiaryIds = Array.from(
        new Set(calculated.map((c) => c.beneficiaryId)),
      );
      const beneficiaries = await tx.user.findMany({
        where: { id: { in: beneficiaryIds } },
        select: { id: true, name: true },
      });
      const nameById = new Map(beneficiaries.map((b) => [b.id, b.name]));

      await tx.commissionRecord.createMany({
        data: calculated.map((c) => ({
          id: `comm-${randomBytes(5).toString('hex')}`,
          orderId: order.id,
          orderNumber: order.number,
          beneficiaryId: c.beneficiaryId,
          beneficiaryName: nameById.get(c.beneficiaryId) ?? 'Partner',
          source: c.source,
          level: c.level,
          type: c.type,
          rateOrAmount: c.rateOrAmount,
          baseAmount: c.baseAmount,
          amount: c.amount,
          status: CommissionStatus.pending,
          policyApplied: c.policyApplied,
          categoryId: c.categoryId,
          categoryName: c.categoryName,
        })),
      });
    }

    // 2nd+ Order Loyalty Cashback
    const discountedSubtotal = Math.max(
      0,
      roundMoney(Number(order.subtotal) - Number(order.discount)),
    );
    const cashbackAmount = calculateLoyaltyCashback({
      enabled: settings.cashbackEnabled,
      customerOrderSequence: order.customerOrderSequence,
      eligibleSubtotal: discountedSubtotal,
      type: settings.cashbackType,
      value: Number(settings.cashbackValue),
    });

    if (cashbackAmount > 0 && order.userId) {
      await tx.order.update({
        where: { id: order.id },
        data: {
          cashbackAmount,
          cashbackStatus: 'pending',
          cashbackType: settings.cashbackType,
          cashbackRateOrAmount: settings.cashbackValue,
        },
      });
    }
  }

  /**
   * Approves pending commissions and credits pending 2nd+ order cashback when an order
   * reaches delivered / completed, updating isolated per-program buckets + wallet ledger.
   */
  async approveRewardsForOrder(
    tx: Prisma.TransactionClient,
    orderId: string,
  ): Promise<void> {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { commissions: true },
    });
    if (!order) return;

    const pendingCommissions = order.commissions.filter(
      (c) => c.status === CommissionStatus.pending,
    );

    for (const comm of pendingCommissions) {
      const beneficiary = await tx.user.findUnique({
        where: { id: comm.beneficiaryId },
      });
      if (!beneficiary) continue;

      const amt = roundMoney(Number(comm.amount));
      const pb = normalizeProgramBalances(beneficiary.programBalances);
      const nextPb = {
        ...pb,
        ...(comm.source === 'affiliate'
          ? { affiliate: roundMoney(pb.affiliate + amt) }
          : { mlm: roundMoney(pb.mlm + amt) }),
      };
      const nextWallet = roundMoney(Number(beneficiary.walletBalance) + amt);

      await tx.user.update({
        where: { id: beneficiary.id },
        data: {
          walletBalance: nextWallet,
          programBalances: nextPb as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.walletTransaction.create({
        data: {
          id: `wtx-${randomBytes(5).toString('hex')}`,
          userId: beneficiary.id,
          type: 'credit',
          amount: amt,
          description:
            comm.source === 'affiliate'
              ? `Affiliate commission approved for order ${order.number}`
              : `Referral Tier ${comm.level ?? 1} commission approved for order ${order.number}`,
          referenceId: order.id,
          balanceAfter: nextWallet,
        },
      });

      await tx.commissionRecord.update({
        where: { id: comm.id },
        data: {
          status: CommissionStatus.approved,
          approvedAt: new Date(),
        },
      });
    }

    // Credit 2nd+ order cashback if still pending
    if (
      order.userId &&
      order.cashbackStatus === 'pending' &&
      order.cashbackAmount &&
      Number(order.cashbackAmount) > 0
    ) {
      const buyer = await tx.user.findUnique({ where: { id: order.userId } });
      if (buyer) {
        const cbAmt = roundMoney(Number(order.cashbackAmount));
        const pb = normalizeProgramBalances(buyer.programBalances);
        const nextPb = {
          ...pb,
          cashback: roundMoney(pb.cashback + cbAmt),
        };
        const nextWallet = roundMoney(Number(buyer.walletBalance) + cbAmt);

        await tx.user.update({
          where: { id: buyer.id },
          data: {
            walletBalance: nextWallet,
            programBalances: nextPb as unknown as Prisma.InputJsonValue,
          },
        });

        await tx.walletTransaction.create({
          data: {
            id: `wtx-${randomBytes(5).toString('hex')}`,
            userId: buyer.id,
            type: 'credit',
            amount: cbAmt,
            description: `Loyalty cashback credited for order ${order.number}`,
            referenceId: order.id,
            balanceAfter: nextWallet,
          },
        });

        await tx.order.update({
          where: { id: order.id },
          data: { cashbackStatus: 'credited' },
        });
      }
    }
  }

  /**
   * Reverses pending or approved commissions and cashback when an order is cancelled/refunded.
   */
  async reverseRewardsForOrder(
    tx: Prisma.TransactionClient,
    orderId: string,
  ): Promise<void> {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { commissions: true },
    });
    if (!order) return;

    for (const comm of order.commissions) {
      if (comm.status === CommissionStatus.reversed) continue;

      if (comm.status === CommissionStatus.approved) {
        const beneficiary = await tx.user.findUnique({
          where: { id: comm.beneficiaryId },
        });
        if (beneficiary) {
          const amt = roundMoney(Number(comm.amount));
          const pb = normalizeProgramBalances(beneficiary.programBalances);
          const nextPb = {
            ...pb,
            ...(comm.source === 'affiliate'
              ? { affiliate: Math.max(0, roundMoney(pb.affiliate - amt)) }
              : { mlm: Math.max(0, roundMoney(pb.mlm - amt)) }),
          };
          const nextWallet = Math.max(
            0,
            roundMoney(Number(beneficiary.walletBalance) - amt),
          );

          await tx.user.update({
            where: { id: beneficiary.id },
            data: {
              walletBalance: nextWallet,
              programBalances: nextPb as unknown as Prisma.InputJsonValue,
            },
          });

          await tx.walletTransaction.create({
            data: {
              id: `wtx-${randomBytes(5).toString('hex')}`,
              userId: beneficiary.id,
              type: 'reversal',
              amount: -amt,
              description: `Commission reversed for cancelled/refunded order ${order.number}`,
              referenceId: order.id,
              balanceAfter: nextWallet,
            },
          });
        }
      }

      await tx.commissionRecord.update({
        where: { id: comm.id },
        data: { status: CommissionStatus.reversed },
      });
    }

    // Reverse cashback if credited (or mark reversed if pending)
    if (order.cashbackStatus === 'credited' && order.userId && order.cashbackAmount) {
      const buyer = await tx.user.findUnique({ where: { id: order.userId } });
      if (buyer) {
        const cbAmt = roundMoney(Number(order.cashbackAmount));
        const pb = normalizeProgramBalances(buyer.programBalances);
        const nextPb = {
          ...pb,
          cashback: Math.max(0, roundMoney(pb.cashback - cbAmt)),
        };
        const nextWallet = Math.max(
          0,
          roundMoney(Number(buyer.walletBalance) - cbAmt),
        );

        await tx.user.update({
          where: { id: buyer.id },
          data: {
            walletBalance: nextWallet,
            programBalances: nextPb as unknown as Prisma.InputJsonValue,
          },
        });

        await tx.walletTransaction.create({
          data: {
            id: `wtx-${randomBytes(5).toString('hex')}`,
            userId: buyer.id,
            type: 'reversal',
            amount: -cbAmt,
            description: `Cashback reversed for cancelled/refunded order ${order.number}`,
            referenceId: order.id,
            balanceAfter: nextWallet,
          },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: { cashbackStatus: 'reversed' },
      });
    } else if (order.cashbackStatus === 'pending') {
      await tx.order.update({
        where: { id: order.id },
        data: { cashbackStatus: 'reversed' },
      });
    }
  }

  // ==========================================================================
  // Affiliate Links & Customer Growth Dashboards
  // ==========================================================================

  async listMyAffiliateLinks(userId: string) {
    return this.prisma.affiliateLink.findMany({
      where: { affiliateId: userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createAffiliateLink(userId: string, dto: CreateAffiliateLinkDto) {
    return this.prisma.affiliateLink.create({
      data: {
        id: `alink-${randomBytes(5).toString('hex')}`,
        affiliateId: userId,
        targetType: dto.targetType,
        targetId: dto.targetId ?? null,
        targetLabel: dto.targetLabel.trim(),
        url: dto.url.trim(),
        shortCode: `LNK-${randomBytes(3).toString('hex').toUpperCase()}`,
      },
    });
  }

  async recordAffiliateClick(shortCode: string) {
    const link = await this.prisma.affiliateLink.findUnique({
      where: { shortCode },
    });
    if (!link) throw new NotFoundException('Affiliate link not found.');

    return this.prisma.affiliateLink.update({
      where: { id: link.id },
      data: {
        clicks: { increment: 1 },
        uniqueVisitors: { increment: 1 },
      },
    });
  }

  async getMyEarningsSummary(userId: string) {
    const [user, pendingComms, paidPayouts, pendingCashbackOrders] =
      await Promise.all([
        this.prisma.user.findUniqueOrThrow({
          where: { id: userId },
          select: { walletBalance: true, programBalances: true },
        }),
        this.prisma.commissionRecord.groupBy({
          by: ['source'],
          where: { beneficiaryId: userId, status: CommissionStatus.pending },
          _sum: { amount: true },
        }),
        this.prisma.payoutRequest.groupBy({
          by: ['source'],
          where: { userId, status: PayoutStatus.paid },
          _sum: { amount: true },
        }),
        this.prisma.order.aggregate({
          where: { userId, cashbackStatus: 'pending' },
          _sum: { cashbackAmount: true },
        }),
      ]);

    const pb = normalizeProgramBalances(user.programBalances);
    const pendingBySource = new Map(
      pendingComms.map((p) => [p.source, Number(p._sum.amount ?? 0)]),
    );
    const paidBySource = new Map(
      paidPayouts.map((p) => [p.source, Number(p._sum.amount ?? 0)]),
    );

    return {
      combinedWalletBalance: Number(user.walletBalance),
      programs: {
        affiliate: {
          available: pb.affiliate,
          pending: roundMoney(pendingBySource.get('affiliate') ?? 0),
          paidOut: roundMoney(paidBySource.get(PayoutSource.affiliate) ?? 0),
        },
        mlm: {
          available: pb.mlm,
          pending: roundMoney(pendingBySource.get('mlm') ?? 0),
          paidOut: roundMoney(paidBySource.get(PayoutSource.mlm) ?? 0),
        },
        cashback: {
          available: pb.cashback,
          pending: roundMoney(Number(pendingCashbackOrders._sum.cashbackAmount ?? 0)),
          paidOut: roundMoney(paidBySource.get(PayoutSource.cashback) ?? 0),
        },
      },
    };
  }

  async getMyNetworkTree(userId: string, maxDepth = 3) {
    const allUsers = await this.prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        referralCode: true,
        sponsorId: true,
        createdAt: true,
      },
    });

    const childrenBySponsor = new Map<string, typeof allUsers>();
    for (const u of allUsers) {
      if (u.sponsorId) {
        const list = childrenBySponsor.get(u.sponsorId) ?? [];
        list.push(u);
        childrenBySponsor.set(u.sponsorId, list);
      }
    }

    const buildNode = (
      parentId: string,
      depth: number,
      visited: Set<string>,
    ): Array<{
      id: string;
      name: string;
      email: string;
      referralCode: string;
      tier: number;
      createdAt: Date;
      children: unknown[];
    }> => {
      if (depth > maxDepth) return [];
      const kids = childrenBySponsor.get(parentId) ?? [];
      return kids
        .filter((k) => !visited.has(k.id))
        .map((k) => {
          const nextVisited = new Set(visited);
          nextVisited.add(k.id);
          return {
            id: k.id,
            name: k.name,
            email: k.email,
            referralCode: k.referralCode,
            tier: depth,
            createdAt: k.createdAt,
            children: buildNode(k.id, depth + 1, nextVisited),
          };
        });
    };

    return buildNode(userId, 1, new Set([userId]));
  }

  // ==========================================================================
  // Admin Commissions & MLM Rules Management
  // ==========================================================================

  async listAdminCommissions(query: AdminCommissionQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.CommissionRecordWhereInput = {};
    if (query.source) where.source = query.source;
    if (query.status) where.status = query.status;
    if (query.beneficiaryId) where.beneficiaryId = query.beneficiaryId;

    const [items, total] = await Promise.all([
      this.prisma.commissionRecord.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.commissionRecord.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async listMlmLevels() {
    return this.prisma.mlmLevel.findMany({ orderBy: { level: 'asc' } });
  }

  async replaceMlmLevels(dto: UpdateMlmLevelsDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.mlmLevel.deleteMany();
      await tx.mlmLevel.createMany({
        data: dto.levels.map((l) => ({
          id: `mlm-l${l.level}`,
          level: l.level,
          type: l.type,
          value: l.value,
          active: l.active ?? true,
        })),
      });
      return tx.mlmLevel.findMany({ orderBy: { level: 'asc' } });
    });
  }

  async listCategoryMlmRules() {
    return this.prisma.categoryMlmRule.findMany({
      include: { category: { select: { id: true, name: true, slug: true } } },
      orderBy: { scopeKey: 'asc' },
    });
  }

  async upsertCategoryMlmRule(dto: UpsertCategoryMlmRuleDto) {
    const scopeKey = dto.scopeKey.trim();
    const categoryId = scopeKey === '__wholesale__' ? null : dto.categoryId ?? null;

    return this.prisma.categoryMlmRule.upsert({
      where: { scopeKey },
      update: {
        categoryId,
        enabled: dto.enabled ?? true,
        minOrderAmount: dto.minOrderAmount ?? 0,
        levels: dto.levels as unknown as Prisma.InputJsonValue,
      },
      create: {
        id: `cmlm-${randomBytes(5).toString('hex')}`,
        scopeKey,
        categoryId,
        enabled: dto.enabled ?? true,
        minOrderAmount: dto.minOrderAmount ?? 0,
        levels: dto.levels as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async deleteCategoryMlmRule(id: string) {
    const exists = await this.prisma.categoryMlmRule.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Category MLM rule not found.');
    await this.prisma.categoryMlmRule.delete({ where: { id } });
    return { deleted: true, id };
  }
}
