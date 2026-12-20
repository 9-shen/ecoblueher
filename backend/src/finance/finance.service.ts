import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PayoutSource,
  PayoutStatus,
  Prisma,
} from '@prisma/client';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import {
  normalizeProgramBalances,
  roundMoney,
} from '../orders/order-domain.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminPayoutQueryDto,
  PaymentWebhookDto,
  RequestPayoutDto,
  UpdatePaymentGatewayDto,
  UpdatePayoutStatusDto,
} from './dto/finance.dto';

export const CASHBACK_MIN_PAYOUT_MAD = 50;

const DECLINED_PAYOUT_STATUSES = new Set<PayoutStatus>([
  PayoutStatus.declined,
  PayoutStatus.rejected,
]);

@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  // ==========================================================================
  // Wallet Transactions Ledger
  // ==========================================================================

  async listMyWalletTransactions(userId: string, page = 1, pageSize = 25) {
    const safePage = Math.max(1, page);
    const safeSize = Math.min(100, Math.max(1, pageSize));

    const [items, total] = await Promise.all([
      this.prisma.walletTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (safePage - 1) * safeSize,
        take: safeSize,
      }),
      this.prisma.walletTransaction.count({ where: { userId } }),
    ]);

    return {
      items,
      total,
      page: safePage,
      pageSize: safeSize,
      totalPages: Math.max(1, Math.ceil(total / safeSize)),
    };
  }

  // ==========================================================================
  // Independent Per-Program Payout Requests (Strict Isolation)
  // ==========================================================================

  async listMyPayouts(userId: string, source?: PayoutSource) {
    return this.prisma.payoutRequest.findMany({
      where: {
        userId,
        ...(source ? { source } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Submits an isolated per-program payout request inside a transaction:
   * - Affiliate & Referral min: settings.affiliateMinPayout (default 200 MAD)
   * - Cashback min: 50 MAD
   * - Strictly checks ONLY programBalances[source] (NEVER borrows across programs).
   */
  async requestPayout(userId: string, dto: RequestPayoutDto) {
    const amount = roundMoney(dto.amount);
    if (amount <= 0) {
      throw new BadRequestException('Payout amount must be greater than 0.');
    }

    return this.prisma.$transaction(async (tx) => {
      const [user, settings] = await Promise.all([
        tx.user.findUnique({ where: { id: userId } }),
        tx.storeSettings.findUnique({ where: { id: 1 } }),
      ]);

      if (!user) throw new NotFoundException('User not found.');

      const minThreshold =
        dto.source === PayoutSource.cashback
          ? CASHBACK_MIN_PAYOUT_MAD
          : Number(settings?.affiliateMinPayout ?? 200);

      if (amount < minThreshold) {
        throw new BadRequestException(
          `Minimum withdrawal for ${dto.source} is ${minThreshold.toFixed(2)} MAD.`,
        );
      }

      const pb = normalizeProgramBalances(user.programBalances);
      const bucketAvailable = pb[dto.source];

      if (amount > bucketAvailable) {
        throw new BadRequestException(
          `Insufficient ${dto.source} balance (${bucketAvailable.toFixed(2)} MAD available). Withdrawals are strictly isolated per program.`,
        );
      }

      const nextPb = {
        ...pb,
        [dto.source]: Math.max(0, roundMoney(bucketAvailable - amount)),
      };
      const nextWallet = Math.max(
        0,
        roundMoney(Number(user.walletBalance) - amount),
      );

      await tx.user.update({
        where: { id: user.id },
        data: {
          walletBalance: nextWallet,
          programBalances: nextPb as unknown as Prisma.InputJsonValue,
        },
      });

      const payoutId = `pay-${randomBytes(5).toString('hex')}`;
      const payout = await tx.payoutRequest.create({
        data: {
          id: payoutId,
          userId: user.id,
          userName: user.name,
          source: dto.source,
          amount,
          method: dto.method,
          accountDetails: dto.accountDetails.trim(),
          status: PayoutStatus.pending,
        },
      });

      await tx.walletTransaction.create({
        data: {
          id: `wtx-${randomBytes(5).toString('hex')}`,
          userId: user.id,
          type: 'payout',
          amount: -amount,
          description: `${dto.source.toUpperCase()} payout request (${dto.method})`,
          referenceId: payoutId,
          balanceAfter: nextWallet,
        },
      });

      return payout;
    });
  }

  async listAdminPayouts(query: AdminPayoutQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.PayoutRequestWhereInput = {};
    if (query.source) where.source = query.source;
    if (query.status) where.status = query.status;

    const [items, total] = await Promise.all([
      this.prisma.payoutRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.payoutRequest.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  /**
   * Updates payout status inside a transaction.
   * Declining/rejecting a non-declined payout atomically restores the exact
   * program bucket AND wallet_balance once.
   */
  async updateAdminPayoutStatus(payoutId: string, dto: UpdatePayoutStatusDto) {
    return this.prisma.$transaction(async (tx) => {
      const payout = await tx.payoutRequest.findUnique({
        where: { id: payoutId },
      });
      if (!payout) throw new NotFoundException('Payout request not found.');

      const wasDeclined = DECLINED_PAYOUT_STATUSES.has(payout.status);
      const isNowDeclined = DECLINED_PAYOUT_STATUSES.has(dto.status);

      if (wasDeclined && !isNowDeclined) {
        throw new BadRequestException(
          'A declined payout cannot be re-opened; the customer must submit a new request.',
        );
      }

      if (!wasDeclined && isNowDeclined) {
        const user = await tx.user.findUnique({ where: { id: payout.userId } });
        if (user) {
          const amt = roundMoney(Number(payout.amount));
          const pb = normalizeProgramBalances(user.programBalances);
          const nextPb = {
            ...pb,
            [payout.source]: roundMoney(pb[payout.source] + amt),
          };
          const nextWallet = roundMoney(Number(user.walletBalance) + amt);

          await tx.user.update({
            where: { id: user.id },
            data: {
              walletBalance: nextWallet,
              programBalances: nextPb as unknown as Prisma.InputJsonValue,
            },
          });

          await tx.walletTransaction.create({
            data: {
              id: `wtx-${randomBytes(5).toString('hex')}`,
              userId: user.id,
              type: 'credit',
              amount: amt,
              description: `Refund for declined ${payout.source.toUpperCase()} payout ${payout.id}`,
              referenceId: payout.id,
              balanceAfter: nextWallet,
            },
          });
        }
      }

      return tx.payoutRequest.update({
        where: { id: payoutId },
        data: {
          status: dto.status,
          processedAt: new Date(),
        },
      });
    });
  }

  // ==========================================================================
  // Payment Gateways & Signed Webhooks (PayPal / YouCan Pay)
  // ==========================================================================

  async listPublicPaymentGateways() {
    return this.prisma.paymentGateway.findMany({
      where: { enabled: true },
      orderBy: { id: 'asc' },
    });
  }

  async listAdminPaymentGateways() {
    return this.prisma.paymentGateway.findMany({ orderBy: { id: 'asc' } });
  }

  async updateAdminPaymentGateway(
    id: PaymentMethod,
    dto: UpdatePaymentGatewayDto,
  ) {
    const exists = await this.prisma.paymentGateway.findUnique({
      where: { id },
    });
    if (!exists) throw new NotFoundException('Payment gateway not found.');

    return this.prisma.paymentGateway.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.description !== undefined && {
          description: dto.description.trim(),
        }),
        ...(dto.enabled !== undefined && { enabled: dto.enabled }),
        ...(dto.fee !== undefined && { fee: dto.fee }),
        ...(dto.sandboxMode !== undefined && { sandboxMode: dto.sandboxMode }),
        ...(dto.minAmount !== undefined && { minAmount: dto.minAmount }),
        ...(dto.maxAmount !== undefined && { maxAmount: dto.maxAmount }),
        ...(dto.details !== undefined && { details: dto.details }),
        ...(dto.publicKey !== undefined && { publicKey: dto.publicKey }),
      },
    });
  }

  async handlePaymentWebhook(
    provider: string,
    signatureHeader: string | undefined,
    dto: PaymentWebhookDto,
  ) {
    if (provider !== 'paypal' && provider !== 'youcan_pay') {
      throw new BadRequestException('Unsupported payment webhook provider.');
    }

    const secret = this.config.get<string>(
      'PAYMENT_WEBHOOK_SECRET',
      'ecoblueher_dev_webhook_secret',
    );
    const expected = createHmac('sha256', secret)
      .update(JSON.stringify(dto))
      .digest('hex');

    if (
      !signatureHeader ||
      signatureHeader.length !== expected.length ||
      !timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expected))
    ) {
      throw new UnauthorizedException('Invalid webhook signature.');
    }

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: dto.orderId } });
      if (!order) throw new NotFoundException('Order not found.');

      if (order.paymentStatus === PaymentStatus.paid) {
        return { ok: true, idempotent: true, orderId: order.id };
      }

      if (dto.event === 'paid' || dto.event === 'payment.captured') {
        await tx.order.update({
          where: { id: order.id },
          data: {
            paymentStatus: PaymentStatus.paid,
            transactionId: dto.transactionId,
            status:
              order.status === OrderStatus.pending_payment
                ? OrderStatus.processing
                : order.status,
            notes: {
              create: [
                {
                  id: `on-${randomBytes(5).toString('hex')}`,
                  author: `Webhook (${provider})`,
                  text: `Payment confirmed (${dto.transactionId}).`,
                },
              ],
            },
          },
        });
      }

      return { ok: true, idempotent: false, orderId: order.id };
    });
  }
}
