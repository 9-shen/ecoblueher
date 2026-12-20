import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CurrencyCode,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  ProductType,
} from '@prisma/client';
import { randomBytes } from 'crypto';
import { AuthUserPayload } from '../common/auth/current-user.decorator';
import { CouponsService } from '../coupons/coupons.service';
import { GrowthService } from '../growth/growth.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddOrderNoteDto,
  AdminEditOrderDto,
  AdminOrderQueryDto,
  PlaceOrderDto,
  UpdateOrderStatusDto,
} from './dto/orders.dto';
import {
  calculateShippingFee,
  calculateWalletCheckoutApplication,
  deductCombinedWalletWaterfall,
  normalizeProgramBalances,
  restoreWalletBucketsFromBreakdown,
  roundMoney,
  type WalletSourceBreakdown,
} from './order-domain.util';

const ORDER_FULL_INCLUDE = {
  items: true,
  notes: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.OrderInclude;

const CANCELLED_OR_REFUNDED = new Set<OrderStatus>([
  OrderStatus.cancelled,
  OrderStatus.refunded,
]);

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly couponsService: CouponsService,
    private readonly growthService: GrowthService,
  ) {}

  // ==========================================================================
  // Checkout (Retail & Wholesale, Atomic Stock Lock, Combined Wallet Waterfall)
  // ==========================================================================

  async placeOrder(dto: PlaceOrderDto, authUser?: AuthUserPayload) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Your cart is empty.');
    }

    const orderType = dto.orderType ?? 'retail';

    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.storeSettings.findUnique({ where: { id: 1 } });
      if (!settings) {
        throw new BadRequestException('Store settings are not initialized.');
      }

      if (!authUser && !settings.guestCheckoutEnabled) {
        throw new ForbiddenException('Please sign in to place an order.');
      }

      if (orderType === 'wholesale' && !authUser) {
        throw new ForbiddenException(
          'Please sign in to place a B2B wholesale order.',
        );
      }

      const totalQty = dto.items.reduce((sum, it) => sum + it.quantity, 0);
      if (orderType === 'wholesale' && totalQty < settings.wholesaleMinOrderQty) {
        throw new BadRequestException(
          `Wholesale orders require at least ${settings.wholesaleMinOrderQty} total units (currently ${totalQty}).`,
        );
      }

      const gateway = await tx.paymentGateway.findUnique({
        where: { id: dto.paymentMethod },
      });
      if (!gateway || !gateway.enabled) {
        throw new BadRequestException(
          `Selected payment method (${dto.paymentMethod}) is unavailable.`,
        );
      }

      // 1. Resolve items, prices, and ATOMICALLY decrement stock
      const resolvedItems: Array<{
        productId: string;
        variationId: string | null;
        variationLabel: string | null;
        title: string;
        sku: string;
        quantity: number;
        unitPrice: number;
        total: number;
      }> = [];

      const variableParentIdsToSync = new Set<string>();

      for (const line of dto.items) {
        const product = await tx.product.findUnique({
          where: { id: line.productId },
          include: { variations: true },
        });
        if (!product || product.status !== 'published') {
          throw new NotFoundException(
            `Product ${line.productId} is unavailable.`,
          );
        }

        if (product.productType === ProductType.variable) {
          if (!line.variationId) {
            throw new BadRequestException(
              `Please select a variation for "${product.title}".`,
            );
          }

          const variation = product.variations.find(
            (v) => v.id === line.variationId && v.enabled,
          );
          if (!variation) {
            throw new BadRequestException(
              `Selected variation for "${product.title}" is unavailable.`,
            );
          }

          const decremented = await tx.productVariation.updateMany({
            where: {
              id: variation.id,
              productId: product.id,
              enabled: true,
              stockQty: { gte: line.quantity },
            },
            data: { stockQty: { decrement: line.quantity } },
          });

          if (decremented.count === 0) {
            throw new ConflictException(
              `Insufficient stock for "${product.title}" (${variation.sku}).`,
            );
          }

          variableParentIdsToSync.add(product.id);

          const unitPrice = this.resolveUnitPrice(
            orderType,
            Number(variation.regularPrice),
            variation.salePrice != null ? Number(variation.salePrice) : null,
            variation.wholesalePrice != null
              ? Number(variation.wholesalePrice)
              : product.wholesalePrice != null
                ? Number(product.wholesalePrice)
                : null,
          );

          const attrs = (variation.attributes as Record<string, string>) ?? {};
          const variationLabel = Object.entries(attrs)
            .map(([k, v]) => `${k}: ${v}`)
            .join(' · ');

          resolvedItems.push({
            productId: product.id,
            variationId: variation.id,
            variationLabel: variationLabel || null,
            title: product.title,
            sku: variation.sku,
            quantity: line.quantity,
            unitPrice,
            total: roundMoney(unitPrice * line.quantity),
          });
        } else {
          const decremented = await tx.product.updateMany({
            where: {
              id: product.id,
              stockQty: { gte: line.quantity },
            },
            data: { stockQty: { decrement: line.quantity } },
          });

          if (decremented.count === 0) {
            throw new ConflictException(
              `Insufficient stock for "${product.title}" (${product.sku}).`,
            );
          }

          const unitPrice = this.resolveUnitPrice(
            orderType,
            Number(product.regularPrice),
            product.salePrice != null ? Number(product.salePrice) : null,
            product.wholesalePrice != null ? Number(product.wholesalePrice) : null,
          );

          resolvedItems.push({
            productId: product.id,
            variationId: null,
            variationLabel: null,
            title: product.title,
            sku: product.sku,
            quantity: line.quantity,
            unitPrice,
            total: roundMoney(unitPrice * line.quantity),
          });
        }
      }

      // Sync parent stockQty for modified variable products
      for (const parentId of variableParentIdsToSync) {
        await this.syncVariableParentStock(tx, parentId);
      }

      // 2. Totals: Subtotal, Coupon, Shipping, VAT
      const subtotal = roundMoney(
        resolvedItems.reduce((sum, item) => sum + item.total, 0),
      );

      let discount = 0;
      let appliedCouponCode: string | null = null;
      if (dto.couponCode?.trim()) {
        const couponRes = await this.couponsService.validateCoupon(
          { code: dto.couponCode, subtotal },
          tx,
        );
        discount = couponRes.discountAmount;
        appliedCouponCode = couponRes.code;
      }

      const discountedSubtotal = Math.max(0, roundMoney(subtotal - discount));
      const shipping = calculateShippingFee({
        discountedSubtotal,
        totalQty,
        flatShippingFee: Number(settings.flatShippingFee),
        freeShippingThreshold: Number(settings.freeShippingThreshold),
        freeShippingByQtyEnabled: settings.freeShippingByQtyEnabled,
        freeShippingMinQty: settings.freeShippingMinQty,
      });

      const vatRate = Number(settings.vatRate);
      const tax =
        vatRate > 0 ? roundMoney((discountedSubtotal * vatRate) / 100) : 0;
      const baseOrderTotal = roundMoney(discountedSubtotal + shipping + tax);

      // 3. Combined Shop with Wallet Waterfall
      const buyer = authUser
        ? await tx.user.findUnique({ where: { id: authUser.id } })
        : null;

      const walletCalc = calculateWalletCheckoutApplication({
        baseOrderTotal,
        gatewayFee: Number(gateway.fee),
        paymentMethod: dto.paymentMethod,
        useWalletBalance: Boolean(dto.useWalletBalance),
        walletBalance: buyer ? Number(buyer.walletBalance) : 0,
        hasAccount: Boolean(buyer),
      });

      if (!walletCalc.ok) {
        throw new BadRequestException(walletCalc.error || 'Wallet payment error.');
      }

      // 4. Affiliate attribution (block self-referral) & frozen sponsor chain snapshot
      let affiliateId: string | null = null;
      let affiliateCode: string | null = null;
      if (dto.affiliateCode?.trim()) {
        const refCode = dto.affiliateCode.trim().toUpperCase();
        const partner = await tx.user.findFirst({
          where: {
            referralCode: { equals: refCode, mode: 'insensitive' },
            status: 'active',
          },
          select: { id: true, referralCode: true },
        });
        if (partner) {
          const isSelf = buyer && partner.id === buyer.id;
          if (!isSelf || !settings.affiliateBlockSelfReferral) {
            affiliateId = partner.id;
            affiliateCode = partner.referralCode;
          }
        }
      }

      const sponsorChainSnapshot = buyer
        ? await this.resolveSponsorChainSnapshot(tx, buyer.sponsorId)
        : [];

      const orderId = `ord-${randomBytes(5).toString('hex')}`;
      const orderNumber = `EBH-${new Date().getFullYear()}-${randomBytes(3)
        .toString('hex')
        .toUpperCase()}`;

      let walletSourceBreakdown: WalletSourceBreakdown | null = null;
      if (buyer && walletCalc.walletApplied > 0) {
        const pb = normalizeProgramBalances(buyer.programBalances);
        const deduction = deductCombinedWalletWaterfall(
          Number(buyer.walletBalance),
          pb,
          walletCalc.walletApplied,
        );
        walletSourceBreakdown = deduction.breakdown;

        await tx.user.update({
          where: { id: buyer.id },
          data: {
            walletBalance: deduction.nextWalletBalance,
            programBalances: deduction.nextProgramBalances as unknown as Prisma.InputJsonValue,
          },
        });

        await tx.walletTransaction.create({
          data: {
            id: `wtx-${randomBytes(5).toString('hex')}`,
            userId: buyer.id,
            type: 'debit',
            amount: -walletCalc.walletApplied,
            description: `Shop with Wallet payment for order ${orderNumber}`,
            referenceId: orderId,
            balanceAfter: deduction.nextWalletBalance,
          },
        });
      }

      // 5. Initial status & payment status
      const paymentStatus = walletCalc.isFullWalletPayment
        ? PaymentStatus.paid
        : walletCalc.effectivePaymentMethod === PaymentMethod.wire
          ? PaymentStatus.awaiting_wire
          : PaymentStatus.pending;

      const orderStatus = walletCalc.isFullWalletPayment
        ? OrderStatus.processing
        : walletCalc.effectivePaymentMethod === PaymentMethod.wire
          ? OrderStatus.awaiting_wire
          : walletCalc.effectivePaymentMethod === PaymentMethod.cod
            ? OrderStatus.processing
            : OrderStatus.pending_payment;

      // Qualifying order sequence for 2nd+ order cashback (Phase 5 reads this)
      let customerOrderSequence: number | null = null;
      if (buyer) {
        const priorQualifying = await tx.order.count({
          where: {
            userId: buyer.id,
            status: {
              notIn: [OrderStatus.cancelled, OrderStatus.refunded, OrderStatus.failed],
            },
          },
        });
        customerOrderSequence = priorQualifying + 1;
      }

      const created = await tx.order.create({
        data: {
          id: orderId,
          number: orderNumber,
          orderType,
          userId: buyer?.id ?? null,
          customerName: dto.customerName.trim(),
          customerEmail: dto.customerEmail.trim().toLowerCase(),
          customerPhone: dto.customerPhone.trim(),
          status: orderStatus,
          subtotal,
          discount,
          couponCode: appliedCouponCode,
          shipping,
          tax,
          total: walletCalc.orderTotal,
          currency: dto.currency ?? CurrencyCode.MAD,
          paymentMethod: walletCalc.effectivePaymentMethod,
          paymentStatus,
          affiliateId,
          affiliateCode,
          sponsorChainSnapshot,
          shippingAddress: dto.shippingAddress as unknown as Prisma.InputJsonValue,
          customerOrderSequence,
          walletAmountUsed:
            walletCalc.walletApplied > 0 ? walletCalc.walletApplied : null,
          walletSourceBreakdown: walletSourceBreakdown
            ? (walletSourceBreakdown as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          walletRefunded: false,
          items: {
            create: resolvedItems.map((it) => ({
              id: `oi-${randomBytes(5).toString('hex')}`,
              productId: it.productId,
              variationId: it.variationId,
              variationLabel: it.variationLabel,
              title: it.title,
              sku: it.sku,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              total: it.total,
            })),
          },
          notes: {
            create: [
              {
                id: `on-${randomBytes(5).toString('hex')}`,
                author: 'System',
                text: `Order ${orderNumber} placed (${orderType}) via ${walletCalc.effectivePaymentMethod}${walletCalc.walletApplied > 0 ? ` — ${walletCalc.walletApplied.toFixed(2)} MAD paid from wallet` : ''}.`,
              },
            ],
          },
        },
        include: ORDER_FULL_INCLUDE,
      });

      await this.growthService.createPendingRewardsForOrder(tx, created.id);

      return tx.order.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          ...ORDER_FULL_INCLUDE,
          commissions: true,
        },
      });
    });
  }

  // ==========================================================================
  // Customer Order Queries
  // ==========================================================================

  async listMyOrders(userId: string) {
    return this.prisma.order.findMany({
      where: { userId },
      include: ORDER_FULL_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async getMyOrderById(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
      include: ORDER_FULL_INCLUDE,
    });
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  // ==========================================================================
  // Admin Order Listing, Notes, Status Lifecycle & Post-Placement Editing
  // ==========================================================================

  async listAdminOrders(query: AdminOrderQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.OrderWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.orderType) where.orderType = query.orderType;
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { number: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        { customerEmail: { contains: q, mode: 'insensitive' } },
        { customerPhone: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: ORDER_FULL_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getAdminOrderById(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        ...ORDER_FULL_INCLUDE,
        commissions: true,
      },
    });
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  async addOrderNote(orderId: string, author: string, dto: AddOrderNoteDto) {
    const exists = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Order not found.');

    return this.prisma.orderNote.create({
      data: {
        id: `on-${randomBytes(5).toString('hex')}`,
        orderId,
        author,
        text: dto.text.trim(),
      },
    });
  }

  /**
   * Transitions order status inside a transaction.
   * On cancel/refund: restores inventory once and restores exact wallet buckets once (guarded by walletRefunded).
   */
  async updateOrderStatus(
    orderId: string,
    actorLabel: string,
    dto: UpdateOrderStatusDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) throw new NotFoundException('Order not found.');

      const wasCancelledOrRefunded = CANCELLED_OR_REFUNDED.has(order.status);
      const isNowCancelledOrRefunded = CANCELLED_OR_REFUNDED.has(dto.status);

      // Restore inventory once when transitioning into cancelled/refunded
      if (!wasCancelledOrRefunded && isNowCancelledOrRefunded) {
        const parentsToSync = new Set<string>();
        for (const item of order.items) {
          if (item.variationId) {
            await tx.productVariation.updateMany({
              where: { id: item.variationId },
              data: { stockQty: { increment: item.quantity } },
            });
            parentsToSync.add(item.productId);
          } else {
            await tx.product.updateMany({
              where: { id: item.productId },
              data: { stockQty: { increment: item.quantity } },
            });
          }
        }
        for (const pid of parentsToSync) {
          await this.syncVariableParentStock(tx, pid);
        }
      }

      // Restore exact wallet buckets ONCE (idempotency guard: walletRefunded)
      let walletRefunded = order.walletRefunded;
      if (
        isNowCancelledOrRefunded &&
        !order.walletRefunded &&
        order.userId &&
        order.walletAmountUsed &&
        Number(order.walletAmountUsed) > 0
      ) {
        const user = await tx.user.findUnique({ where: { id: order.userId } });
        if (user) {
          const breakdown = (order.walletSourceBreakdown as WalletSourceBreakdown | null) ?? {
            storeCredit: Number(order.walletAmountUsed),
            cashback: 0,
            mlm: 0,
            affiliate: 0,
          };
          const restored = restoreWalletBucketsFromBreakdown(
            Number(user.walletBalance),
            normalizeProgramBalances(user.programBalances),
            breakdown,
          );

          await tx.user.update({
            where: { id: user.id },
            data: {
              walletBalance: restored.nextWalletBalance,
              programBalances: restored.nextProgramBalances as unknown as Prisma.InputJsonValue,
            },
          });

          await tx.walletTransaction.create({
            data: {
              id: `wtx-${randomBytes(5).toString('hex')}`,
              userId: user.id,
              type: 'credit',
              amount: restored.totalRestored,
              description: `Wallet refund for ${dto.status} order ${order.number}`,
              referenceId: order.id,
              balanceAfter: restored.nextWalletBalance,
            },
          });

          walletRefunded = true;
        }
      }

      const nextPaymentStatus =
        dto.status === OrderStatus.refunded
          ? PaymentStatus.refunded
          : dto.status === OrderStatus.delivered || dto.status === OrderStatus.completed
            ? PaymentStatus.paid
            : order.paymentStatus;

      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          status: dto.status,
          paymentStatus: nextPaymentStatus,
          walletRefunded,
          notes: {
            create: [
              {
                id: `on-${randomBytes(5).toString('hex')}`,
                author: actorLabel,
                text:
                  dto.note?.trim() ||
                  `Order status changed from ${order.status} to ${dto.status}.`,
              },
            ],
          },
        },
        include: ORDER_FULL_INCLUDE,
      });

      if (
        dto.status === OrderStatus.delivered ||
        dto.status === OrderStatus.completed
      ) {
        await this.growthService.approveRewardsForOrder(tx, orderId);
      } else if (isNowCancelledOrRefunded) {
        await this.growthService.reverseRewardsForOrder(tx, orderId);
      }

      return tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: {
          ...ORDER_FULL_INCLUDE,
          commissions: true,
        },
      });
    });
  }

  /**
   * Post-placement Admin order editing with automatic stock delta reconciliation.
   */
  async adminEditOrder(
    orderId: string,
    actorLabel: string,
    dto: AdminEditOrderDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) throw new NotFoundException('Order not found.');

      const settings = await tx.storeSettings.findUnique({ where: { id: 1 } });
      const vatRate = settings ? Number(settings.vatRate) : 0;

      let subtotal = Number(order.subtotal);

      if (dto.items && dto.items.length > 0) {
        // Build old qty map keyed by productId::variationId
        const oldQtyMap = new Map<string, number>();
        for (const oldItem of order.items) {
          const key = `${oldItem.productId}::${oldItem.variationId ?? ''}`;
          oldQtyMap.set(key, (oldQtyMap.get(key) ?? 0) + oldItem.quantity);
        }

        const newQtyMap = new Map<string, number>();
        for (const newItem of dto.items) {
          const key = `${newItem.productId}::${newItem.variationId ?? ''}`;
          newQtyMap.set(key, (newQtyMap.get(key) ?? 0) + newItem.quantity);
        }

        // Reconcile stock deltas (newQty - oldQty)
        const allKeys = new Set([...oldQtyMap.keys(), ...newQtyMap.keys()]);
        const parentsToSync = new Set<string>();

        for (const key of allKeys) {
          const [productId, rawVarId] = key.split('::');
          const variationId = rawVarId || null;
          const delta = (newQtyMap.get(key) ?? 0) - (oldQtyMap.get(key) ?? 0);

          if (delta > 0) {
            if (variationId) {
              const res = await tx.productVariation.updateMany({
                where: { id: variationId, productId, stockQty: { gte: delta } },
                data: { stockQty: { decrement: delta } },
              });
              if (res.count === 0) {
                throw new ConflictException(
                  `Insufficient stock to increase quantity by ${delta} for variation ${variationId}.`,
                );
              }
              parentsToSync.add(productId);
            } else {
              const res = await tx.product.updateMany({
                where: { id: productId, stockQty: { gte: delta } },
                data: { stockQty: { decrement: delta } },
              });
              if (res.count === 0) {
                throw new ConflictException(
                  `Insufficient stock to increase quantity by ${delta} for product ${productId}.`,
                );
              }
            }
          } else if (delta < 0) {
            const restoreQty = Math.abs(delta);
            if (variationId) {
              await tx.productVariation.updateMany({
                where: { id: variationId, productId },
                data: { stockQty: { increment: restoreQty } },
              });
              parentsToSync.add(productId);
            } else {
              await tx.product.updateMany({
                where: { id: productId },
                data: { stockQty: { increment: restoreQty } },
              });
            }
          }
        }

        for (const pid of parentsToSync) {
          await this.syncVariableParentStock(tx, pid);
        }

        // Rebuild order_items rows
        const rebuiltItems: Prisma.OrderItemCreateManyInput[] = [];
        for (const item of dto.items) {
          const product = await tx.product.findUnique({
            where: { id: item.productId },
            include: { variations: true },
          });
          if (!product) {
            throw new NotFoundException(`Product ${item.productId} not found.`);
          }

          const variation = item.variationId
            ? product.variations.find((v) => v.id === item.variationId)
            : null;
          const fallbackPrice = variation
            ? Number(variation.salePrice ?? variation.regularPrice)
            : Number(product.salePrice ?? product.regularPrice);
          const unitPrice = roundMoney(item.unitPrice ?? fallbackPrice);

          const attrs = (variation?.attributes as Record<string, string>) ?? {};
          const variationLabel = variation
            ? Object.entries(attrs)
                .map(([k, v]) => `${k}: ${v}`)
                .join(' · ')
            : null;

          rebuiltItems.push({
            id: `oi-${randomBytes(5).toString('hex')}`,
            orderId,
            productId: product.id,
            variationId: variation?.id ?? null,
            variationLabel,
            title: product.title,
            sku: variation?.sku ?? product.sku,
            quantity: item.quantity,
            unitPrice,
            total: roundMoney(unitPrice * item.quantity),
          });
        }

        await tx.orderItem.deleteMany({ where: { orderId } });
        await tx.orderItem.createMany({ data: rebuiltItems });

        subtotal = roundMoney(
          rebuiltItems.reduce((sum, i) => sum + Number(i.total), 0),
        );
      }

      const discount =
        dto.discount !== undefined ? roundMoney(dto.discount) : Number(order.discount);
      const shipping =
        dto.shipping !== undefined ? roundMoney(dto.shipping) : Number(order.shipping);
      const discountedSubtotal = Math.max(0, roundMoney(subtotal - discount));
      const tax = vatRate > 0 ? roundMoney((discountedSubtotal * vatRate) / 100) : 0;
      const total = roundMoney(discountedSubtotal + shipping + tax);

      return tx.order.update({
        where: { id: orderId },
        data: {
          ...(dto.customerName !== undefined && {
            customerName: dto.customerName.trim(),
          }),
          ...(dto.customerEmail !== undefined && {
            customerEmail: dto.customerEmail.trim().toLowerCase(),
          }),
          ...(dto.customerPhone !== undefined && {
            customerPhone: dto.customerPhone.trim(),
          }),
          ...(dto.shippingAddress !== undefined && {
            shippingAddress: dto.shippingAddress as Prisma.InputJsonValue,
          }),
          subtotal,
          discount,
          shipping,
          tax,
          total,
          notes: {
            create: [
              {
                id: `on-${randomBytes(5).toString('hex')}`,
                author: actorLabel,
                text:
                  dto.note?.trim() ||
                  `Order edited by admin (new total: ${total.toFixed(2)} MAD).`,
              },
            ],
          },
        },
        include: ORDER_FULL_INCLUDE,
      });
    });
  }

  // ==========================================================================
  // Internal Helpers
  // ==========================================================================

  private resolveUnitPrice(
    orderType: 'retail' | 'wholesale',
    regularPrice: number,
    salePrice: number | null,
    wholesalePrice: number | null,
  ): number {
    if (orderType === 'wholesale' && wholesalePrice != null && wholesalePrice > 0) {
      return roundMoney(wholesalePrice);
    }
    if (salePrice != null && salePrice > 0 && salePrice < regularPrice) {
      return roundMoney(salePrice);
    }
    return roundMoney(regularPrice);
  }

  private async syncVariableParentStock(
    tx: Prisma.TransactionClient,
    productId: string,
  ): Promise<void> {
    const variations = await tx.productVariation.findMany({
      where: { productId, enabled: true },
      select: { stockQty: true },
    });
    const totalStock = variations.reduce((sum, v) => sum + Math.max(0, v.stockQty), 0);
    await tx.product.update({
      where: { id: productId },
      data: { stockQty: totalStock },
    });
  }

  private async resolveSponsorChainSnapshot(
    tx: Prisma.TransactionClient,
    firstSponsorId: string | null,
    maxDepth = 10,
  ): Promise<string[]> {
    const chain: string[] = [];
    const visited = new Set<string>();
    let curr = firstSponsorId;

    while (curr && chain.length < maxDepth) {
      if (visited.has(curr)) break;
      visited.add(curr);
      const sponsor = await tx.user.findUnique({
        where: { id: curr },
        select: { id: true, sponsorId: true },
      });
      if (!sponsor) break;
      chain.push(sponsor.id);
      curr = sponsor.sponsorId;
    }

    return chain;
  }
}
