import { Injectable } from '@nestjs/common';
import { CommissionStatus, OrderStatus, PayoutStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverviewReport() {
    const [
      revenueAgg,
      ordersByStatus,
      totalCustomers,
      totalProducts,
      commissionsByStatus,
      payoutsByStatus,
    ] = await Promise.all([
      this.prisma.order.aggregate({
        where: {
          status: {
            notIn: [
              OrderStatus.cancelled,
              OrderStatus.refunded,
              OrderStatus.failed,
            ],
          },
        },
        _sum: { total: true, subtotal: true, discount: true },
        _count: { id: true },
      }),
      this.prisma.order.groupBy({
        by: ['status'],
        _count: { id: true },
        _sum: { total: true },
      }),
      this.prisma.user.count(),
      this.prisma.product.count(),
      this.prisma.commissionRecord.groupBy({
        by: ['status'],
        _sum: { amount: true },
        _count: { id: true },
      }),
      this.prisma.payoutRequest.groupBy({
        by: ['status'],
        _sum: { amount: true },
        _count: { id: true },
      }),
    ]);

    const commSummary = Object.fromEntries(
      Object.values(CommissionStatus).map((s) => [s, { count: 0, amount: 0 }]),
    );
    for (const row of commissionsByStatus) {
      commSummary[row.status] = {
        count: row._count.id,
        amount: Number(row._sum.amount ?? 0),
      };
    }

    const payoutSummary = Object.fromEntries(
      Object.values(PayoutStatus).map((s) => [s, { count: 0, amount: 0 }]),
    );
    for (const row of payoutsByStatus) {
      payoutSummary[row.status] = {
        count: row._count.id,
        amount: Number(row._sum.amount ?? 0),
      };
    }

    return {
      currency: 'MAD',
      qualifyingOrdersCount: revenueAgg._count.id,
      grossRevenueMad: Number(revenueAgg._sum.total ?? 0),
      subtotalMad: Number(revenueAgg._sum.subtotal ?? 0),
      discountsMad: Number(revenueAgg._sum.discount ?? 0),
      totalUsers: totalCustomers,
      totalProducts,
      ordersByStatus: ordersByStatus.map((r) => ({
        status: r.status,
        count: r._count.id,
        totalMad: Number(r._sum.total ?? 0),
      })),
      commissions: commSummary,
      payouts: payoutSummary,
    };
  }

  /**
   * Live PostgreSQL row counts across all 24 normalized tables for Dev Space.
   */
  async getLiveDatabaseCounts() {
    const [
      users,
      addresses,
      payoutPreferences,
      categories,
      products,
      productCategories,
      productAttributes,
      productVariations,
      coupons,
      orders,
      orderItems,
      orderNotes,
      affiliateLinks,
      mlmLevels,
      categoryMlmRules,
      commissions,
      walletTransactions,
      payoutRequests,
      paymentGateways,
      slides,
      homepageBlocks,
      pages,
      contactMessages,
      settings,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.userAddress.count(),
      this.prisma.userPayoutPreference.count(),
      this.prisma.category.count(),
      this.prisma.product.count(),
      this.prisma.productCategory.count(),
      this.prisma.productAttribute.count(),
      this.prisma.productVariation.count(),
      this.prisma.coupon.count(),
      this.prisma.order.count(),
      this.prisma.orderItem.count(),
      this.prisma.orderNote.count(),
      this.prisma.affiliateLink.count(),
      this.prisma.mlmLevel.count(),
      this.prisma.categoryMlmRule.count(),
      this.prisma.commissionRecord.count(),
      this.prisma.walletTransaction.count(),
      this.prisma.payoutRequest.count(),
      this.prisma.paymentGateway.count(),
      this.prisma.heroSlide.count(),
      this.prisma.homepageBlock.count(),
      this.prisma.cmsPage.count(),
      this.prisma.contactMessage.count(),
      this.prisma.storeSettings.count(),
    ]);

    const counts = {
      users,
      addresses,
      payoutPreferences,
      categories,
      products,
      productCategories,
      productAttributes,
      productVariations,
      coupons,
      orders,
      orderItems,
      orderNotes,
      affiliateLinks,
      mlmLevels,
      categoryMlmRules,
      commissions,
      walletTransactions,
      payoutRequests,
      paymentGateways,
      slides,
      homepageBlocks,
      pages,
      contactMessages,
      settings,
    };

    return {
      tables: 24,
      totalRows: Object.values(counts).reduce((sum, n) => sum + n, 0),
      counts,
    };
  }
}
