import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthUserPayload } from '../common/auth/current-user.decorator';
import { SAFE_USER_DETAIL_SELECT } from '../common/auth/user-select';
import { PrismaService } from '../prisma/prisma.service';

const STAFF_ROLES = new Set<UserRole>([
  UserRole.super_admin,
  UserRole.manager,
  UserRole.support,
]);

@Injectable()
export class BootstrapService {
  constructor(private readonly prisma: PrismaService) {}

  async getBootstrapState(authUser?: AuthUserPayload) {
    const isStaff = authUser ? STAFF_ROLES.has(authUser.role) : false;

    const [
      categories,
      products,
      paymentGateways,
      slides,
      homepageBlocks,
      pages,
      mlmLevels,
      categoryMlmRules,
      rawSettings,
    ] = await Promise.all([
      this.prisma.category.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.product.findMany({
        where: isStaff ? undefined : { status: 'published' },
        include: {
          productCategories: { select: { categoryId: true } },
          attributes: true,
          variations: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.paymentGateway.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.heroSlide.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.homepageBlock.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.cmsPage.findMany({ orderBy: { slug: 'asc' } }),
      this.prisma.mlmLevel.findMany({ orderBy: { level: 'asc' } }),
      this.prisma.categoryMlmRule.findMany({ orderBy: { scopeKey: 'asc' } }),
      this.prisma.storeSettings.findUnique({ where: { id: 1 } }),
    ]);

    // Map products to frontend Product shape
    const mappedProducts = products.map((p) => ({
      id: p.id,
      productType: p.productType,
      title: p.title,
      slug: p.slug,
      shortDescription: p.shortDescription,
      longDescription: p.longDescription,
      sku: p.sku,
      regularPrice: Number(p.regularPrice),
      salePrice: p.salePrice != null ? Number(p.salePrice) : null,
      wholesalePrice: p.wholesalePrice != null ? Number(p.wholesalePrice) : null,
      wholesaleMinQty: p.wholesaleMinQty ?? undefined,
      stockQty: p.stockQty,
      lowStockThreshold: p.lowStockThreshold,
      categoryIds: p.productCategories.map((pc) => pc.categoryId),
      featuredImage: p.featuredImage || '/images/product_argan_elixir_1796159224674.jpg',
      galleryImages: Array.isArray(p.galleryImages) ? (p.galleryImages as string[]) : [],
      tags: Array.isArray(p.tags) ? (p.tags as string[]) : [],
      weightKg: Number(p.weightKg),
      dimensions: p.dimensions,
      status: p.status,
      affiliateCommissionOverride:
        p.affiliateCommissionOverride != null
          ? Number(p.affiliateCommissionOverride)
          : null,
      affiliateCommissionType: p.affiliateCommissionType,
      mlmExcluded: p.mlmExcluded,
      featured: p.featured,
      attributes: p.attributes.map((a) => ({
        id: a.id,
        name: a.name,
        values: Array.isArray(a.values) ? (a.values as string[]) : [],
        usedForVariations: a.usedForVariations,
        displayType: a.displayType,
        swatches: (a.swatches as Record<string, string> | null) ?? undefined,
      })),
      variations: p.variations.map((v) => ({
        id: v.id,
        sku: v.sku,
        attributes: (v.attributes as Record<string, string>) ?? {},
        regularPrice: Number(v.regularPrice),
        salePrice: v.salePrice != null ? Number(v.salePrice) : null,
        wholesalePrice: v.wholesalePrice != null ? Number(v.wholesalePrice) : null,
        stockQty: v.stockQty,
        image: v.image ?? undefined,
        enabled: v.enabled,
      })),
      createdAt: p.createdAt.toISOString(),
    }));

    const mappedCategories = categories.map((c) => ({
      id: c.id,
      parentId: c.parentId,
      name: c.name,
      slug: c.slug,
      description: c.description,
      featuredImage: c.featuredImage ?? undefined,
      metaTitle: c.metaTitle ?? undefined,
      metaDescription: c.metaDescription ?? undefined,
      sortOrder: c.sortOrder,
      visible: c.visible,
      isDefault: c.isDefault,
    }));

    const mappedGateways = paymentGateways.map((g) => ({
      id: g.id,
      title: g.title,
      description: g.description,
      enabled: g.enabled,
      fee: Number(g.fee),
      sandboxMode: g.sandboxMode,
      minAmount: Number(g.minAmount),
      maxAmount: Number(g.maxAmount),
      details: g.details ?? undefined,
      publicKey: g.publicKey ?? undefined,
    }));

    const mappedMlmLevels = mlmLevels.map((l) => ({
      id: l.id,
      level: l.level,
      type: l.type,
      value: Number(l.value),
      active: l.active,
    }));

    const mappedCategoryMlmRules = categoryMlmRules.map((r) => ({
      categoryId: r.scopeKey,
      enabled: r.enabled,
      minOrderAmount: Number(r.minOrderAmount),
      levels: Array.isArray(r.levels) ? r.levels : [],
    }));

    const settings = {
      storeName: rawSettings?.storeName ?? 'ecoblueher',
      currency: rawSettings?.currency ?? 'MAD',
      vatRate: Number(rawSettings?.vatRate ?? 0),
      flatShippingFee: Number(rawSettings?.flatShippingFee ?? 45),
      freeShippingThreshold: Number(rawSettings?.freeShippingThreshold ?? 0),
      freeShippingByQtyEnabled: rawSettings?.freeShippingByQtyEnabled ?? false,
      freeShippingMinQty: rawSettings?.freeShippingMinQty ?? 3,
      wholesaleMinOrderQty: rawSettings?.wholesaleMinOrderQty ?? 5,
      guestCheckoutEnabled: rawSettings?.guestCheckoutEnabled ?? true,
      maxImageUploadSizeMb: rawSettings?.maxImageUploadSizeMb ?? 1,
      affiliateEnabled: rawSettings?.affiliateEnabled ?? true,
      affiliateCookieDays: rawSettings?.affiliateCookieDays ?? 30,
      affiliateAttributionModel: rawSettings?.affiliateAttributionModel ?? 'last_click',
      affiliateBlockSelfReferral: rawSettings?.affiliateBlockSelfReferral ?? true,
      affiliateDefaultRate: Number(rawSettings?.affiliateDefaultRate ?? 8),
      affiliateDefaultCommissionType:
        rawSettings?.affiliateDefaultCommissionType ?? 'percentage',
      affiliateHoldDays: rawSettings?.affiliateHoldDays ?? 14,
      affiliateMinPayout: Number(rawSettings?.affiliateMinPayout ?? 200),
      affiliateAutoApprove: rawSettings?.affiliateAutoApprove ?? false,
      mlmEnabled: rawSettings?.mlmEnabled ?? true,
      mlmMinOrderAmount: Number(rawSettings?.mlmMinOrderAmount ?? 100),
      programPolicy: rawSettings?.programPolicy ?? 'stack',
      cashbackEnabled: rawSettings?.cashbackEnabled ?? true,
      cashbackType: rawSettings?.cashbackType ?? 'fixed',
      cashbackValue: Number(rawSettings?.cashbackValue ?? 5),
      categoryMlmRules: mappedCategoryMlmRules,
      categoryAffiliateRules: Array.isArray(
        (rawSettings?.storefrontTheme as Record<string, unknown> | null)
          ?.affiliateCategoryRules,
      )
        ? ((rawSettings?.storefrontTheme as Record<string, unknown>)
            .affiliateCategoryRules as unknown[])
        : [],
      storefrontTheme: rawSettings?.storefrontTheme ?? undefined,
      shopMegaMenu: rawSettings?.shopMegaMenu ?? undefined,
    };

    // Role-scoped private data
    let users: unknown[] = [];
    let orders: unknown[] = [];
    let coupons: unknown[] = [];
    let commissions: unknown[] = [];
    let walletTransactions: unknown[] = [];
    let payoutRequests: unknown[] = [];
    let affiliateLinks: unknown[] = [];
    let contactMessages: unknown[] = [];
    let currentUserId: string | null = null;

    if (authUser) {
      currentUserId = authUser.id;

      if (isStaff) {
        const [
          dbUsers,
          dbOrders,
          dbCoupons,
          dbComms,
          dbWtx,
          dbPayouts,
          dbLinks,
          dbMsgs,
        ] = await Promise.all([
          this.prisma.user.findMany({
            select: SAFE_USER_DETAIL_SELECT,
            orderBy: { createdAt: 'desc' },
          }),
          this.prisma.order.findMany({
            include: { items: true, notes: { orderBy: { createdAt: 'asc' } } },
            orderBy: { createdAt: 'desc' },
          }),
          this.prisma.coupon.findMany({ orderBy: { expiresAt: 'desc' } }),
          this.prisma.commissionRecord.findMany({ orderBy: { createdAt: 'desc' } }),
          this.prisma.walletTransaction.findMany({ orderBy: { createdAt: 'desc' } }),
          this.prisma.payoutRequest.findMany({ orderBy: { createdAt: 'desc' } }),
          this.prisma.affiliateLink.findMany({ orderBy: { createdAt: 'desc' } }),
          this.prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' } }),
        ]);

        users = dbUsers.map((u) => this.mapUser(u));
        orders = dbOrders.map((o) => this.mapOrder(o));
        coupons = dbCoupons.map((c) => ({
          code: c.code,
          type: c.type,
          value: Number(c.value),
          minOrderAmount: Number(c.minOrderAmount),
          active: c.active,
          expiresAt: c.expiresAt.toISOString(),
        }));
        commissions = dbComms.map((c) => this.mapCommission(c));
        walletTransactions = dbWtx.map((w) => this.mapWalletTx(w));
        payoutRequests = dbPayouts.map((p) => this.mapPayout(p));
        affiliateLinks = dbLinks.map((l) => this.mapAffiliateLink(l));
        contactMessages = dbMsgs.map((m) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          subject: m.subject,
          message: m.message,
          status: m.status,
          createdAt: m.createdAt.toISOString(),
        }));
      } else {
        // Customer: fetch own data + public directory fields of their downline network
        const [
          me,
          allBasicUsers,
          myOrders,
          myComms,
          myWtx,
          myPayouts,
          myLinks,
        ] = await Promise.all([
          this.prisma.user.findUnique({
            where: { id: authUser.id },
            select: SAFE_USER_DETAIL_SELECT,
          }),
          this.prisma.user.findMany({
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              role: true,
              status: true,
              referralCode: true,
              sponsorId: true,
              affiliateStatus: true,
              walletBalance: true,
              programBalances: true,
              createdAt: true,
            },
          }),
          this.prisma.order.findMany({
            where: { userId: authUser.id },
            include: { items: true, notes: { orderBy: { createdAt: 'asc' } } },
            orderBy: { createdAt: 'desc' },
          }),
          this.prisma.commissionRecord.findMany({
            where: { beneficiaryId: authUser.id },
            orderBy: { createdAt: 'desc' },
          }),
          this.prisma.walletTransaction.findMany({
            where: { userId: authUser.id },
            orderBy: { createdAt: 'desc' },
          }),
          this.prisma.payoutRequest.findMany({
            where: { userId: authUser.id },
            orderBy: { createdAt: 'desc' },
          }),
          this.prisma.affiliateLink.findMany({
            where: { affiliateId: authUser.id },
            orderBy: { createdAt: 'desc' },
          }),
        ]);

        // Filter basic users to self + downlines (BFS)
        const downlineIds = new Set<string>([authUser.id]);
        const queue = [authUser.id];
        while (queue.length > 0) {
          const curr = queue.shift()!;
          for (const u of allBasicUsers) {
            if (u.sponsorId === curr && !downlineIds.has(u.id)) {
              downlineIds.add(u.id);
              queue.push(u.id);
            }
          }
        }

        const scopedUsers = allBasicUsers
          .filter((u) => downlineIds.has(u.id))
          .map((u) =>
            u.id === authUser.id && me
              ? this.mapUser(me)
              : this.mapUser({ ...u, addresses: [], payoutPreference: null }),
          );

        users = scopedUsers;
        orders = myOrders.map((o) => this.mapOrder(o));
        commissions = myComms.map((c) => this.mapCommission(c));
        walletTransactions = myWtx.map((w) => this.mapWalletTx(w));
        payoutRequests = myPayouts.map((p) => this.mapPayout(p));
        affiliateLinks = myLinks.map((l) => this.mapAffiliateLink(l));
      }
    }

    return {
      currentUserId,
      state: {
        users,
        categories: mappedCategories,
        products: mappedProducts,
        coupons,
        orders,
        affiliateLinks,
        mlmLevels: mappedMlmLevels,
        commissions,
        walletTransactions,
        payoutRequests,
        paymentGateways: mappedGateways,
        slides: slides.map((s) => ({
          id: s.id,
          title: s.title,
          subtitle: s.subtitle,
          buttonText: s.buttonText,
          buttonLink: s.buttonLink,
          image: s.image,
          active: s.active,
          order: s.sortOrder,
        })),
        homepageBlocks: homepageBlocks.map((b) => ({
          id: b.id,
          type: b.type,
          title: b.title,
          subtitle: b.subtitle,
          active: b.active,
          order: b.sortOrder,
          itemCount: b.itemCount,
          categoryId: b.categoryId,
          categoryIds: Array.isArray(b.categoryIds) ? b.categoryIds : undefined,
          ctaLabel: b.ctaLabel ?? undefined,
          ctaHref: b.ctaHref ?? undefined,
          flashEndsAt: b.flashEndsAt ? b.flashEndsAt.toISOString() : undefined,
          flashBadgeText: b.flashBadgeText ?? undefined,
          flashProductIds: Array.isArray(b.flashProductIds)
            ? b.flashProductIds
            : undefined,
          displayMode: b.displayMode ?? undefined,
          columns: b.columns ?? undefined,
          accentColor: b.accentColor ?? undefined,
          backgroundColor: b.backgroundColor ?? undefined,
          cardStyle: b.cardStyle ?? undefined,
          showStockBar: b.showStockBar ?? undefined,
          showBuyNow: b.showBuyNow ?? undefined,
        })),
        pages: pages.map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.title,
          excerpt: p.excerpt,
          content: p.content,
          updatedAt: p.updatedAt.toISOString(),
        })),
        contactMessages,
        settings,
      },
    };
  }

  private mapUser(u: Record<string, unknown>) {
    const rawPref = u.payoutPreference as Record<string, unknown> | null | undefined;
    const rawAddrs = Array.isArray(u.addresses) ? u.addresses : [];
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      password: '',
      phone: u.phone ?? '',
      role: u.role,
      status: u.status,
      referralCode: u.referralCode,
      sponsorId: u.sponsorId ?? null,
      affiliateStatus: u.affiliateStatus,
      affiliateCommissionOverride:
        u.affiliateCommissionOverride != null
          ? Number(u.affiliateCommissionOverride)
          : undefined,
      affiliateCommissionType: u.affiliateCommissionType ?? undefined,
      walletBalance: Number(u.walletBalance ?? 0),
      programBalances: u.programBalances ?? { affiliate: 0, mlm: 0, cashback: 0 },
      payoutPreference: rawPref
        ? {
            method: rawPref.method,
            paypalEmail: rawPref.paypalEmail ?? undefined,
            bankName: rawPref.bankName ?? undefined,
            accountHolder: rawPref.accountHolder ?? undefined,
            ibanOrRib: rawPref.ibanOrRib ?? undefined,
            swiftCode: rawPref.swiftCode ?? undefined,
            customMethodName: rawPref.customMethodName ?? undefined,
            customDetails: rawPref.customDetails ?? undefined,
            updatedAt:
              rawPref.updatedAt instanceof Date
                ? rawPref.updatedAt.toISOString()
                : undefined,
          }
        : undefined,
      createdAt:
        u.createdAt instanceof Date ? u.createdAt.toISOString() : String(u.createdAt),
      addresses: rawAddrs,
    };
  }

  private mapOrder(o: Record<string, unknown>) {
    const items = Array.isArray(o.items) ? o.items : [];
    const notes = Array.isArray(o.notes) ? o.notes : [];
    return {
      id: o.id,
      number: o.number,
      orderType: o.orderType,
      userId: o.userId ?? null,
      customerName: o.customerName,
      customerEmail: o.customerEmail,
      customerPhone: o.customerPhone,
      status: o.status,
      subtotal: Number(o.subtotal),
      discount: Number(o.discount),
      couponCode: o.couponCode ?? undefined,
      shipping: Number(o.shipping),
      tax: Number(o.tax),
      total: Number(o.total),
      currency: o.currency,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      transactionId: o.transactionId ?? undefined,
      affiliateId: o.affiliateId ?? null,
      affiliateCode: o.affiliateCode ?? null,
      sponsorChainSnapshot: Array.isArray(o.sponsorChainSnapshot)
        ? o.sponsorChainSnapshot
        : [],
      shippingAddress: o.shippingAddress,
      cashbackAmount: o.cashbackAmount != null ? Number(o.cashbackAmount) : undefined,
      cashbackStatus: o.cashbackStatus ?? undefined,
      cashbackType: o.cashbackType ?? undefined,
      cashbackRateOrAmount:
        o.cashbackRateOrAmount != null ? Number(o.cashbackRateOrAmount) : undefined,
      customerOrderSequence: o.customerOrderSequence ?? undefined,
      walletAmountUsed:
        o.walletAmountUsed != null ? Number(o.walletAmountUsed) : undefined,
      walletSourceBreakdown: o.walletSourceBreakdown ?? undefined,
      walletRefunded: Boolean(o.walletRefunded),
      items: items.map((it: Record<string, unknown>) => ({
        productId: it.productId,
        variationId: it.variationId ?? undefined,
        variationLabel: it.variationLabel ?? undefined,
        title: it.title,
        sku: it.sku,
        quantity: it.quantity,
        unitPrice: Number(it.unitPrice),
        total: Number(it.total),
      })),
      notes: notes.map((n: Record<string, unknown>) => ({
        id: n.id,
        author: n.author,
        text: n.text,
        createdAt:
          n.createdAt instanceof Date
            ? n.createdAt.toISOString()
            : String(n.createdAt),
      })),
      createdAt:
        o.createdAt instanceof Date ? o.createdAt.toISOString() : String(o.createdAt),
    };
  }

  private mapCommission(c: Record<string, unknown>) {
    return {
      id: c.id,
      orderId: c.orderId,
      orderNumber: c.orderNumber,
      beneficiaryId: c.beneficiaryId,
      beneficiaryName: c.beneficiaryName,
      source: c.source,
      level: c.level ?? null,
      type: c.type,
      rateOrAmount: Number(c.rateOrAmount),
      baseAmount: Number(c.baseAmount),
      amount: Number(c.amount),
      status: c.status,
      policyApplied: c.policyApplied,
      categoryId: c.categoryId ?? null,
      categoryName: c.categoryName ?? null,
      createdAt:
        c.createdAt instanceof Date ? c.createdAt.toISOString() : String(c.createdAt),
      approvedAt:
        c.approvedAt instanceof Date ? c.approvedAt.toISOString() : undefined,
    };
  }

  private mapWalletTx(w: Record<string, unknown>) {
    return {
      id: w.id,
      userId: w.userId,
      type: w.type,
      amount: Number(w.amount),
      description: w.description,
      referenceId: w.referenceId,
      balanceAfter: Number(w.balanceAfter),
      createdAt:
        w.createdAt instanceof Date ? w.createdAt.toISOString() : String(w.createdAt),
    };
  }

  private mapPayout(p: Record<string, unknown>) {
    return {
      id: p.id,
      userId: p.userId,
      userName: p.userName,
      source: p.source,
      amount: Number(p.amount),
      method: p.method,
      accountDetails: p.accountDetails,
      status: p.status,
      createdAt:
        p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt),
      processedAt:
        p.processedAt instanceof Date ? p.processedAt.toISOString() : undefined,
    };
  }

  private mapAffiliateLink(l: Record<string, unknown>) {
    return {
      id: l.id,
      affiliateId: l.affiliateId,
      targetType: l.targetType,
      targetId: l.targetId ?? undefined,
      targetLabel: l.targetLabel,
      url: l.url,
      shortCode: l.shortCode,
      clicks: l.clicks,
      uniqueVisitors: l.uniqueVisitors,
      conversions: l.conversions,
      revenue: Number(l.revenue),
      commissionEarned: Number(l.commissionEarned),
      createdAt:
        l.createdAt instanceof Date ? l.createdAt.toISOString() : String(l.createdAt),
    };
  }
}
