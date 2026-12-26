import type {
  Category,
  CategoryAffiliateRule,
  CategoryMlmRule,
  CommissionRecord,
  CommissionValueType,
  Coupon,
  CurrencyCode,
  MlmLevel,
  MlmTreeNode,
  Order,
  OrderItem,
  PayoutRequest,
  PayoutSource,
  Product,
  StoreSettings,
  User,
} from './types';

import { getActiveExchangeRates, type ExchangeRatesMap } from './exchange-rates';

export const DEFAULT_MLM_SCOPE_ID = 'default';
export const WHOLESALE_MLM_SCOPE_ID = '__wholesale__';

export function getAffiliateDefaultCommissionType(
  settings: Pick<StoreSettings, 'affiliateDefaultCommissionType'>
): CommissionValueType {
  return settings.affiliateDefaultCommissionType === 'fixed' ? 'fixed' : 'percentage';
}

export function formatAffiliateCommissionLabel(
  value: number,
  type: CommissionValueType,
  currency: CurrencyCode = 'MAD'
): string {
  if (type === 'fixed') {
    return `${formatMoney(value, currency)} / unit`;
  }
  return `${value}%`;
}

export interface ResolvedProductAffiliateRule {
  source: 'product' | 'category' | 'partner' | 'default';
  sourceLabel: string;
  enabled: boolean;
  type: CommissionValueType;
  value: number;
  categoryId?: string;
}

export function upsertCategoryAffiliateRule(
  rules: CategoryAffiliateRule[] | undefined,
  nextRule: CategoryAffiliateRule
): CategoryAffiliateRule[] {
  const existing = Array.isArray(rules) ? rules : [];
  const rawVal = Number.isFinite(nextRule.value) ? Math.max(0, nextRule.value) : 0;
  const normalized: CategoryAffiliateRule = {
    categoryId: nextRule.categoryId,
    enabled: Boolean(nextRule.enabled),
    type: nextRule.type === 'fixed' ? 'fixed' : 'percentage',
    value: nextRule.type === 'fixed' ? rawVal : Math.min(100, rawVal),
  };
  const idx = existing.findIndex((r) => r.categoryId === normalized.categoryId);
  if (idx >= 0) {
    return existing.map((r, i) => (i === idx ? normalized : r));
  }
  return [...existing, normalized];
}

export function removeCategoryAffiliateRule(
  rules: CategoryAffiliateRule[] | undefined,
  categoryId: string
): CategoryAffiliateRule[] {
  if (!Array.isArray(rules)) return [];
  return rules.filter((r) => r.categoryId !== categoryId);
}

/**
 * Resolves the effective Affiliate Commission rule for a product.
 * Precedence:
 * 1. Product-specific override (product.affiliateCommissionOverride)
 * 2. Category-specific rule (direct product.categoryIds -> ancestor parent category)
 * 3. Partner-specific override (partner.affiliateCommissionOverride)
 * 4. Global Store Affiliate Default
 */
export function resolveProductAffiliateRule(params: {
  product: Product | null;
  categories?: Category[];
  categoryAffiliateRules?: CategoryAffiliateRule[];
  partner?: Pick<User, 'name' | 'affiliateCommissionOverride' | 'affiliateCommissionType'> | null;
  settings: Pick<StoreSettings, 'affiliateEnabled' | 'affiliateDefaultRate' | 'affiliateDefaultCommissionType'>;
}): ResolvedProductAffiliateRule {
  const {
    product,
    categories = [],
    categoryAffiliateRules = [],
    partner = null,
    settings,
  } = params;

  if (!settings.affiliateEnabled) {
    return {
      source: 'default',
      sourceLabel: 'Affiliate Program Disabled',
      enabled: false,
      type: getAffiliateDefaultCommissionType(settings),
      value: 0,
    };
  }

  // 1. Product-specific override
  if (product && product.affiliateCommissionOverride != null) {
    const type: CommissionValueType =
      product.affiliateCommissionType === 'fixed' ? 'fixed' : 'percentage';
    const raw = Math.max(0, Number(product.affiliateCommissionOverride) || 0);
    return {
      source: 'product',
      sourceLabel: `Product Override (${product.title})`,
      enabled: true,
      type,
      value: type === 'fixed' ? raw : Math.min(100, raw),
    };
  }

  // 2. Category-specific rule (direct match, then parent chain)
  if (
    product &&
    Array.isArray(product.categoryIds) &&
    product.categoryIds.length > 0 &&
    categoryAffiliateRules.length > 0
  ) {
    const ruleById = new Map(categoryAffiliateRules.map((r) => [r.categoryId, r]));
    const catById = new Map(categories.map((c) => [c.id, c]));

    for (const catId of product.categoryIds) {
      const matched = ruleById.get(catId);
      if (matched) {
        return {
          source: 'category',
          sourceLabel: `Category Rule (${catById.get(catId)?.name ?? catId})`,
          enabled: matched.enabled,
          type: matched.type === 'fixed' ? 'fixed' : 'percentage',
          value: matched.enabled ? Math.max(0, matched.value) : 0,
          categoryId: catId,
        };
      }
    }

    for (const catId of product.categoryIds) {
      const visited = new Set<string>([catId]);
      let parentId = catById.get(catId)?.parentId ?? null;
      while (parentId && !visited.has(parentId)) {
        visited.add(parentId);
        const matched = ruleById.get(parentId);
        if (matched) {
          return {
            source: 'category',
            sourceLabel: `Category Rule (${catById.get(parentId)?.name ?? parentId})`,
            enabled: matched.enabled,
            type: matched.type === 'fixed' ? 'fixed' : 'percentage',
            value: matched.enabled ? Math.max(0, matched.value) : 0,
            categoryId: parentId,
          };
        }
        parentId = catById.get(parentId)?.parentId ?? null;
      }
    }
  }

  // 3. Partner-specific override
  if (partner && partner.affiliateCommissionOverride != null) {
    const type: CommissionValueType =
      partner.affiliateCommissionType === 'fixed' ? 'fixed' : 'percentage';
    const raw = Math.max(0, Number(partner.affiliateCommissionOverride) || 0);
    return {
      source: 'partner',
      sourceLabel: `Partner Override (${partner.name})`,
      enabled: true,
      type,
      value: type === 'fixed' ? raw : Math.min(100, raw),
    };
  }

  // 4. Global Affiliate Default
  const defaultType = getAffiliateDefaultCommissionType(settings);
  const rawDefault = Math.max(0, Number(settings.affiliateDefaultRate) || 0);
  return {
    source: 'default',
    sourceLabel: 'Global Default',
    enabled: true,
    type: defaultType,
    value: defaultType === 'fixed' ? rawDefault : Math.min(100, rawDefault),
  };
}

export interface ResolvedProductMlmRule {
  scopeId: string;
  scopeLabel: string;
  enabled: boolean;
  minOrderAmount: number;
  levels: MlmLevel[];
  isCustom: boolean;
}

export function normalizeMlmLevels(levels: MlmLevel[]): MlmLevel[] {
  return levels.map((lvl, idx) => ({
    ...lvl,
    id: lvl.id || `mlm-l${idx + 1}`,
    level: idx + 1,
    value: Math.max(0, Number.isFinite(lvl.value) ? lvl.value : 0),
    active: Boolean(lvl.active),
  }));
}

export function upsertCategoryMlmRule(
  rules: CategoryMlmRule[] | undefined,
  nextRule: CategoryMlmRule
): CategoryMlmRule[] {
  const existing = Array.isArray(rules) ? rules : [];
  const normalized: CategoryMlmRule = {
    categoryId: nextRule.categoryId,
    enabled: Boolean(nextRule.enabled),
    minOrderAmount: Math.max(0, Number.isFinite(nextRule.minOrderAmount) ? nextRule.minOrderAmount : 0),
    levels: normalizeMlmLevels(nextRule.levels),
  };
  const idx = existing.findIndex((r) => r.categoryId === normalized.categoryId);
  if (idx >= 0) {
    return existing.map((r, i) => (i === idx ? normalized : r));
  }
  return [...existing, normalized];
}

export function removeCategoryMlmRule(
  rules: CategoryMlmRule[] | undefined,
  categoryId: string
): CategoryMlmRule[] {
  if (!Array.isArray(rules)) return [];
  return rules.filter((r) => r.categoryId !== categoryId);
}

export function getMaxConfiguredMlmDepth(
  defaultLevels: MlmLevel[],
  categoryRules?: CategoryMlmRule[]
): number {
  let maxDepth = Math.max(3, ...defaultLevels.map((l) => l.level));
  if (Array.isArray(categoryRules)) {
    for (const rule of categoryRules) {
      for (const lvl of rule.levels) {
        if (lvl.level > maxDepth) maxDepth = lvl.level;
      }
      if (rule.levels.length > maxDepth) maxDepth = rule.levels.length;
    }
  }
  return maxDepth;
}

/**
 * Resolves which Referral Network commission rule applies to a specific product
 * (and order type). Precedence:
 * 1. Wholesale order ('wholesale') with a custom '__wholesale__' rule
 * 2. Direct match on any of product.categoryIds
 * 3. Ancestor (parent) category rule via categories[].parentId
 * 4. Global Default rule (mlmLevels + mlmMinOrderAmount + mlmEnabled)
 */
export function resolveProductMlmRule(params: {
  product: Product | null;
  orderType?: 'retail' | 'wholesale';
  categories?: Category[];
  categoryMlmRules?: CategoryMlmRule[];
  defaultLevels: MlmLevel[];
  defaultMinOrderAmount: number;
  defaultEnabled: boolean;
}): ResolvedProductMlmRule {
  const {
    product,
    orderType = 'retail',
    categories = [],
    categoryMlmRules = [],
    defaultLevels,
    defaultMinOrderAmount,
    defaultEnabled,
  } = params;

  const ruleById = new Map(categoryMlmRules.map((r) => [r.categoryId, r]));
  const catById = new Map(categories.map((c) => [c.id, c]));

  if (orderType === 'wholesale') {
    const wholesaleRule = ruleById.get(WHOLESALE_MLM_SCOPE_ID);
    if (wholesaleRule) {
      return {
        scopeId: WHOLESALE_MLM_SCOPE_ID,
        scopeLabel: 'Wholesale Products',
        enabled: wholesaleRule.enabled,
        minOrderAmount: Math.max(0, wholesaleRule.minOrderAmount),
        levels: normalizeMlmLevels(wholesaleRule.levels),
        isCustom: true,
      };
    }
  }

  if (product && Array.isArray(product.categoryIds) && product.categoryIds.length > 0) {
    // 1. Direct category match
    for (const catId of product.categoryIds) {
      const matched = ruleById.get(catId);
      if (matched) {
        return {
          scopeId: matched.categoryId,
          scopeLabel: catById.get(catId)?.name ?? catId,
          enabled: matched.enabled,
          minOrderAmount: Math.max(0, matched.minOrderAmount),
          levels: normalizeMlmLevels(matched.levels),
          isCustom: true,
        };
      }
    }

    // 2. Parent category inheritance
    if (catById.size > 0) {
      for (const catId of product.categoryIds) {
        const visited = new Set<string>([catId]);
        let current = catById.get(catId);
        while (current?.parentId && !visited.has(current.parentId)) {
          const parentId = current.parentId;
          visited.add(parentId);
          const matchedParent = ruleById.get(parentId);
          if (matchedParent) {
            return {
              scopeId: matchedParent.categoryId,
              scopeLabel: catById.get(parentId)?.name ?? parentId,
              enabled: matchedParent.enabled,
              minOrderAmount: Math.max(0, matchedParent.minOrderAmount),
              levels: normalizeMlmLevels(matchedParent.levels),
              isCustom: true,
            };
          }
          current = catById.get(parentId);
        }
      }
    }
  }

  return {
    scopeId: DEFAULT_MLM_SCOPE_ID,
    scopeLabel: 'Global Default',
    enabled: defaultEnabled,
    minOrderAmount: Math.max(0, defaultMinOrderAmount),
    levels: normalizeMlmLevels(defaultLevels),
    isCustom: false,
  };
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(
  amountInMad: number,
  currency: CurrencyCode = 'MAD',
  ratesOverride?: ExchangeRatesMap
): string {
  const rates = ratesOverride ?? getActiveExchangeRates();
  const rate = rates[currency] ?? 1;
  const converted = roundMoney(amountInMad * rate);
  if (currency === 'MAD') {
    return `${converted.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} MAD`;
  }
  const symbol = currency === 'EUR' ? '€' : '$';
  return `${symbol}${converted.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getEffectiveProductPrice(product: Product): number {
  if (product.salePrice !== null && product.salePrice > 0 && product.salePrice < product.regularPrice) {
    return product.salePrice;
  }
  return product.regularPrice;
}

export interface OrderTotalsResult {
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  paymentFee: number;
  total: number;
  totalQuantity: number;
  freeShippingReason: 'quantity' | 'amount' | null;
}

export function calculateOrderTotals(params: {
  items: { unitPrice: number; quantity: number }[];
  coupon?: Coupon | null;
  flatShippingFee: number;
  freeShippingThreshold: number;
  freeShippingByQtyEnabled?: boolean;
  freeShippingMinQty?: number;
  shippingOverride?: number | null;
  vatRate?: number;
  paymentFee?: number;
}): OrderTotalsResult {
  const subtotal = roundMoney(
    params.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  );
  const totalQuantity = params.items.reduce(
    (sum, item) => sum + Math.max(0, Math.floor(item.quantity)),
    0
  );

  let discount = 0;
  if (params.coupon && params.coupon.active && subtotal >= params.coupon.minOrderAmount) {
    if (params.coupon.type === 'percentage') {
      discount = roundMoney((subtotal * params.coupon.value) / 100);
    } else {
      discount = roundMoney(Math.min(params.coupon.value, subtotal));
    }
  }

  const netAfterDiscount = roundMoney(Math.max(0, subtotal - discount));
  const safeFlatShipping = roundMoney(Math.max(0, params.flatShippingFee || 0));
  const minQtyThreshold = Math.max(0, Math.floor(params.freeShippingMinQty ?? 0));
  const qualifiesFreeByQty =
    Boolean(params.freeShippingByQtyEnabled) &&
    minQtyThreshold > 0 &&
    totalQuantity > minQtyThreshold;
  const qualifiesFreeByAmount =
    params.freeShippingThreshold > 0 && netAfterDiscount >= params.freeShippingThreshold;

  let shipping = 0;
  let freeShippingReason: 'quantity' | 'amount' | null = null;

  if (netAfterDiscount > 0) {
    if (
      typeof params.shippingOverride === 'number' &&
      Number.isFinite(params.shippingOverride) &&
      params.shippingOverride >= 0
    ) {
      shipping = roundMoney(params.shippingOverride);
    } else if (qualifiesFreeByQty) {
      shipping = 0;
      freeShippingReason = 'quantity';
    } else if (qualifiesFreeByAmount) {
      shipping = 0;
      freeShippingReason = 'amount';
    } else {
      shipping = safeFlatShipping;
    }
  }

  const effectiveVatRate = Math.max(0, params.vatRate ?? 0);
  const tax = effectiveVatRate > 0 ? roundMoney((netAfterDiscount * effectiveVatRate) / 100) : 0;
  const paymentFee = roundMoney(params.paymentFee ?? 0);
  const total = roundMoney(netAfterDiscount + shipping + tax + paymentFee);

  return {
    subtotal,
    discount,
    shipping,
    tax,
    paymentFee,
    total,
    totalQuantity,
    freeShippingReason,
  };
}

/**
 * Traverses sponsorId links upward from a buyer while preventing cycles.
 * Returns ordered upline user IDs: [Level 1 sponsor, Level 2 sponsor, ...].
 */
export function resolveSponsorChain(
  buyerId: string | null,
  users: User[],
  maxDepth: number
): string[] {
  if (!buyerId || maxDepth <= 0) return [];
  const userMap = new Map(users.map((u) => [u.id, u]));
  const chain: string[] = [];
  const visited = new Set<string>([buyerId]);

  let current = userMap.get(buyerId);
  while (current && current.sponsorId && chain.length < maxDepth) {
    const sponsorId = current.sponsorId;
    if (visited.has(sponsorId)) {
      break; // Cycle protection
    }
    const sponsor = userMap.get(sponsorId);
    if (!sponsor) break;
    visited.add(sponsorId);
    chain.push(sponsor.id);
    current = sponsor;
  }

  return chain;
}

/**
 * Computes Affiliate & MLM commissions for an order based on PRD rules:
 * - Policy: stack | affiliate_priority | mlm_only | affiliate_only
 * - Self-referral protection for Affiliate
 * - Per-product affiliate override & MLM exclusion
 * - Configurable MLM levels (percentage or fixed)
 */
export function calculateOrderCommissions(params: {
  order: Pick<
    Order,
    'id' | 'number' | 'userId' | 'subtotal' | 'discount' | 'affiliateId' | 'items'
  > & { orderType?: Order['orderType'] };
  users: User[];
  products: Product[];
  categories?: Category[];
  mlmLevels: MlmLevel[];
  settings: StoreSettings;
  createdAt?: string;
}): CommissionRecord[] {
  const { order, users, products, categories = [], mlmLevels, settings } = params;
  const createdAt = params.createdAt ?? new Date().toISOString();
  const userMap = new Map(users.map((u) => [u.id, u]));
  const productMap = new Map(products.map((p) => [p.id, p]));
  const results: CommissionRecord[] = [];

  const netOrderBase = roundMoney(Math.max(0, order.subtotal - order.discount));
  if (netOrderBase <= 0) return results;

  const discountRatio = order.subtotal > 0 ? netOrderBase / order.subtotal : 1;

  // Determine whether affiliate commission is eligible
  const affiliateUser = order.affiliateId ? userMap.get(order.affiliateId) : undefined;
  const isSelfReferral = Boolean(
    affiliateUser && order.userId && affiliateUser.id === order.userId
  );
  const affiliateEligible = Boolean(
    settings.affiliateEnabled &&
      settings.programPolicy !== 'mlm_only' &&
      affiliateUser &&
      affiliateUser.affiliateStatus === 'approved' &&
      !(settings.affiliateBlockSelfReferral && isSelfReferral)
  );

  // 1. Affiliate Commission
  if (affiliateEligible && affiliateUser) {
    let affiliateTotal = 0;
    const hasPartnerOverride = affiliateUser.affiliateCommissionOverride != null;
    const fallbackRate = hasPartnerOverride
      ? affiliateUser.affiliateCommissionOverride!
      : settings.affiliateDefaultRate;
    const fallbackType: CommissionValueType = hasPartnerOverride
      ? (affiliateUser.affiliateCommissionType ?? 'percentage')
      : getAffiliateDefaultCommissionType(settings);

    let allFixed = order.items.length > 0;
    let singleFixedRate: number | null = null;
    let singlePctRate: number | null = null;

    for (const item of order.items) {
      const product = productMap.get(item.productId) ?? null;
      const itemNet = item.total * discountRatio;
      const resolvedAff = resolveProductAffiliateRule({
        product,
        categories,
        categoryAffiliateRules: settings.categoryAffiliateRules ?? [],
        partner: affiliateUser,
        settings,
      });

      if (!resolvedAff.enabled || resolvedAff.value <= 0) {
        continue;
      }

      if (resolvedAff.type === 'fixed') {
        affiliateTotal += resolvedAff.value * item.quantity;
        singleFixedRate = singleFixedRate === null ? resolvedAff.value : singleFixedRate;
      } else {
        allFixed = false;
        affiliateTotal += (itemNet * resolvedAff.value) / 100;
        singlePctRate = singlePctRate === null ? resolvedAff.value : singlePctRate;
      }
    }

    const roundedAffiliate = roundMoney(affiliateTotal);
    if (roundedAffiliate > 0) {
      const recordType: CommissionValueType =
        allFixed && singleFixedRate !== null ? 'fixed' : 'percentage';
      const recordRate =
        recordType === 'fixed' ? singleFixedRate! : (singlePctRate ?? fallbackRate);
      results.push({
        id: `comm-aff-${order.id}-${affiliateUser.id}`,
        orderId: order.id,
        orderNumber: order.number,
        beneficiaryId: affiliateUser.id,
        beneficiaryName: affiliateUser.name,
        source: 'affiliate',
        level: null,
        type: recordType,
        rateOrAmount: recordRate,
        baseAmount: netOrderBase,
        amount: roundedAffiliate,
        status: 'pending',
        policyApplied: settings.programPolicy,
        createdAt,
      });
    }
  }

  // 2. Referral Network (Category-Scoped & Multi-Tier Downline Commissions)
  const shouldRunMlm =
    settings.mlmEnabled &&
    settings.programPolicy !== 'affiliate_only' &&
    !(settings.programPolicy === 'affiliate_priority' && results.length > 0);

  if (shouldRunMlm && order.userId) {
    const categoryRules = settings.categoryMlmRules ?? [];
    const groupedByScope = new Map<
      string,
      {
        rule: ResolvedProductMlmRule;
        eligibleBase: number;
        eligibleUnits: number;
      }
    >();

    for (const item of order.items as OrderItem[]) {
      const product = productMap.get(item.productId) ?? null;
      if (product?.mlmExcluded) continue;

      const resolved = resolveProductMlmRule({
        product,
        orderType: order.orderType ?? 'retail',
        categories,
        categoryMlmRules: categoryRules,
        defaultLevels: mlmLevels,
        defaultMinOrderAmount: settings.mlmMinOrderAmount,
        defaultEnabled: settings.mlmEnabled,
      });

      const currentGroup = groupedByScope.get(resolved.scopeId) ?? {
        rule: resolved,
        eligibleBase: 0,
        eligibleUnits: 0,
      };
      currentGroup.eligibleBase += item.total * discountRatio;
      currentGroup.eligibleUnits += Math.max(0, item.quantity);
      groupedByScope.set(resolved.scopeId, currentGroup);
    }

    const activeGroups = Array.from(groupedByScope.values())
      .map((group) => ({
        ...group,
        eligibleBase: roundMoney(group.eligibleBase),
      }))
      .filter(
        (group) =>
          group.rule.enabled &&
          group.eligibleBase > 0 &&
          group.eligibleUnits > 0 &&
          group.eligibleBase >= group.rule.minOrderAmount
      );

    if (activeGroups.length > 0) {
      let maxLevel = 0;
      for (const group of activeGroups) {
        for (const lvl of group.rule.levels) {
          if (lvl.active && lvl.level > maxLevel) {
            maxLevel = lvl.level;
          }
        }
      }

      const sponsorChain = resolveSponsorChain(order.userId, users, maxLevel);

      for (const group of activeGroups) {
        const activeLevels = [...group.rule.levels]
          .filter((l) => l.active)
          .sort((a, b) => a.level - b.level);

        for (const levelConfig of activeLevels) {
          const sponsorId = sponsorChain[levelConfig.level - 1];
          if (!sponsorId) continue;
          const sponsor = userMap.get(sponsorId);
          if (!sponsor || sponsor.status !== 'active') continue;

          const amount =
            levelConfig.type === 'percentage'
              ? roundMoney((group.eligibleBase * levelConfig.value) / 100)
              : roundMoney(levelConfig.value * group.eligibleUnits);

          if (amount > 0) {
            const isDefaultScope = group.rule.scopeId === DEFAULT_MLM_SCOPE_ID;
            results.push({
              id: isDefaultScope
                ? `comm-mlm-${order.id}-l${levelConfig.level}-${sponsor.id}`
                : `comm-mlm-${order.id}-${group.rule.scopeId}-l${levelConfig.level}-${sponsor.id}`,
              orderId: order.id,
              orderNumber: order.number,
              beneficiaryId: sponsor.id,
              beneficiaryName: sponsor.name,
              source: 'mlm',
              level: levelConfig.level,
              type: levelConfig.type,
              rateOrAmount: levelConfig.value,
              baseAmount: group.eligibleBase,
              amount,
              status: 'pending',
              policyApplied: settings.programPolicy,
              categoryId: isDefaultScope ? null : group.rule.scopeId,
              categoryName: isDefaultScope ? null : group.rule.scopeLabel,
              createdAt,
            });
          }
        }
      }
    }
  }

  return results;
}

export interface ProductDownlineCommissionTierRow {
  level: number;
  type: 'percentage' | 'fixed';
  value: number;
  beneficiaryId: string | null;
  beneficiaryName: string | null;
  beneficiaryCode: string | null;
  payout: number;
}

export interface ProductDownlineSimulationResult {
  unitPrice: number;
  quantity: number;
  purchaseSubtotal: number;
  excluded: boolean;
  categoryDisabled: boolean;
  belowMinOrder: boolean;
  scopeId: string;
  scopeLabel: string;
  isCustomRule: boolean;
  appliedMinOrderAmount: number;
  tiers: ProductDownlineCommissionTierRow[];
  totalPool: number;
}

/**
 * Simulates upline Referral Network commissions when a downline member purchases
 * a specific product and quantity using the product's resolved category rule
 * (or global fallback tiers).
 */
export function simulateProductDownlineCommissions(params: {
  product: Product | null;
  quantity: number;
  buyerId: string | null;
  users: User[];
  levels: MlmLevel[];
  minOrderAmount: number;
  orderType?: 'retail' | 'wholesale';
  categories?: Category[];
  categoryMlmRules?: CategoryMlmRule[];
  defaultEnabled?: boolean;
  overrideUnitPrice?: number;
}): ProductDownlineSimulationResult {
  const {
    product,
    buyerId,
    users,
    levels,
    minOrderAmount,
    orderType = 'retail',
    categories = [],
    categoryMlmRules,
    defaultEnabled = true,
    overrideUnitPrice,
  } = params;
  const quantity = Math.max(1, Math.floor(params.quantity) || 1);
  const unitPrice =
    typeof overrideUnitPrice === 'number' && overrideUnitPrice >= 0
      ? overrideUnitPrice
      : product
        ? getEffectiveProductPrice(product)
        : 0;
  const purchaseSubtotal = roundMoney(unitPrice * quantity);
  const excluded = Boolean(product?.mlmExcluded);

  const resolvedRule: ResolvedProductMlmRule =
    categoryMlmRules !== undefined
      ? resolveProductMlmRule({
          product,
          orderType,
          categories,
          categoryMlmRules,
          defaultLevels: levels,
          defaultMinOrderAmount: minOrderAmount,
          defaultEnabled,
        })
      : {
          scopeId: DEFAULT_MLM_SCOPE_ID,
          scopeLabel: 'Global Default',
          enabled: defaultEnabled,
          minOrderAmount: Math.max(0, minOrderAmount),
          levels: normalizeMlmLevels(levels),
          isCustom: false,
        };

  const categoryDisabled = !resolvedRule.enabled;
  const appliedMinOrderAmount = resolvedRule.minOrderAmount;
  const belowMinOrder = purchaseSubtotal < appliedMinOrderAmount;

  const activeLevels = [...resolvedRule.levels]
    .filter((l) => l.active)
    .sort((a, b) => a.level - b.level);

  const maxLevel = activeLevels.reduce((max, l) => Math.max(max, l.level), 0);
  const userMap = new Map(users.map((u) => [u.id, u]));
  const sponsorChain = buyerId ? resolveSponsorChain(buyerId, users, maxLevel) : [];

  const eligible =
    Boolean(product) && !excluded && !categoryDisabled && !belowMinOrder && purchaseSubtotal > 0;

  const tiers: ProductDownlineCommissionTierRow[] = activeLevels.map((lvl) => {
    const sponsorId = buyerId ? (sponsorChain[lvl.level - 1] ?? null) : null;
    const sponsor = sponsorId ? userMap.get(sponsorId) : undefined;
    const hasRecipient = !buyerId || Boolean(sponsor && sponsor.status === 'active');

    const rawPayout =
      lvl.type === 'percentage'
        ? roundMoney((purchaseSubtotal * lvl.value) / 100)
        : roundMoney(lvl.value * quantity);

    return {
      level: lvl.level,
      type: lvl.type,
      value: lvl.value,
      beneficiaryId: sponsor?.id ?? null,
      beneficiaryName: sponsor?.name ?? null,
      beneficiaryCode: sponsor?.referralCode ?? null,
      payout: eligible && hasRecipient ? rawPayout : 0,
    };
  });

  const totalPool = roundMoney(tiers.reduce((sum, t) => sum + t.payout, 0));

  return {
    unitPrice,
    quantity,
    purchaseSubtotal,
    excluded,
    categoryDisabled,
    belowMinOrder,
    scopeId: resolvedRule.scopeId,
    scopeLabel: resolvedRule.scopeLabel,
    isCustomRule: resolvedRule.isCustom,
    appliedMinOrderAmount,
    tiers,
    totalPool,
  };
}

/**
 * Reverses commissions associated with a refunded or cancelled order.
 */
export function reverseOrderCommissions(
  commissions: CommissionRecord[],
  orderId: string
): CommissionRecord[] {
  return commissions.map((c) =>
    c.orderId === orderId && c.status !== 'reversed'
      ? { ...c, status: 'reversed' }
      : c
  );
}

/**
 * Builds an interactive MLM referral tree rooted at rootUserId with cycle safety.
 */
export function buildMlmTree(params: {
  rootUserId: string;
  users: User[];
  orders: Order[];
  commissions: CommissionRecord[];
  maxDepth?: number;
}): MlmTreeNode | null {
  const { rootUserId, users, orders, commissions, maxDepth = 5 } = params;
  const userMap = new Map(users.map((u) => [u.id, u]));
  const rootUser = userMap.get(rootUserId);
  if (!rootUser) return null;

  const validOrders = orders.filter(
    (o) => !['cancelled', 'refunded', 'failed'].includes(o.status)
  );

  const personalSalesMap = new Map<string, number>();
  for (const order of validOrders) {
    if (!order.userId) continue;
    personalSalesMap.set(
      order.userId,
      roundMoney((personalSalesMap.get(order.userId) ?? 0) + order.total)
    );
  }

  const childrenBySponsor = new Map<string, User[]>();
  for (const user of users) {
    if (!user.sponsorId) continue;
    const list = childrenBySponsor.get(user.sponsorId) ?? [];
    list.push(user);
    childrenBySponsor.set(user.sponsorId, list);
  }

  const buildNode = (
    user: User,
    depth: number,
    ancestors: Set<string>
  ): MlmTreeNode => {
    const nextAncestors = new Set(ancestors);
    nextAncestors.add(user.id);

    const directChildren =
      depth < maxDepth
        ? (childrenBySponsor.get(user.id) ?? []).filter((c) => !nextAncestors.has(c.id))
        : [];

    const childNodes = directChildren.map((child) =>
      buildNode(child, depth + 1, nextAncestors)
    );

    const personalSales = personalSalesMap.get(user.id) ?? 0;
    const downlineSales = childNodes.reduce(
      (sum, child) => sum + child.personalSales + child.teamSales,
      0
    );
    const totalDownlineCount = childNodes.reduce(
      (sum, child) => sum + 1 + child.totalDownlineCount,
      0
    );

    // Commissions generated for the root user by this node's orders
    const nodeOrderIds = new Set(
      validOrders.filter((o) => o.userId === user.id).map((o) => o.id)
    );
    const commissionsGenerated = roundMoney(
      commissions
        .filter(
          (c) =>
            c.beneficiaryId === rootUserId &&
            c.source === 'mlm' &&
            c.status !== 'reversed' &&
            nodeOrderIds.has(c.orderId)
        )
        .reduce((sum, c) => sum + c.amount, 0)
    );

    return {
      user,
      level: depth,
      personalSales,
      teamSales: roundMoney(downlineSales),
      commissionsGenerated,
      directCount: childNodes.length,
      totalDownlineCount,
      children: childNodes,
    };
  };

  return buildNode(rootUser, 0, new Set<string>());
}

/**
 * Flattens an MLM tree into level summaries (L1, L2, L3...) for reports & tables.
 */
export function summarizeMlmLevels(tree: MlmTreeNode | null): {
  level: number;
  memberCount: number;
  salesVolume: number;
  commissionsEarned: number;
}[] {
  if (!tree) return [];
  const buckets = new Map<
    number,
    { memberCount: number; salesVolume: number; commissionsEarned: number }
  >();

  const walk = (node: MlmTreeNode) => {
    if (node.level > 0) {
      const current = buckets.get(node.level) ?? {
        memberCount: 0,
        salesVolume: 0,
        commissionsEarned: 0,
      };
      current.memberCount += 1;
      current.salesVolume = roundMoney(current.salesVolume + node.personalSales);
      current.commissionsEarned = roundMoney(
        current.commissionsEarned + node.commissionsGenerated
      );
      buckets.set(node.level, current);
    }
    for (const child of node.children) {
      walk(child);
    }
  };

  walk(tree);

  return Array.from(buckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([level, stats]) => ({ level, ...stats }));
}

export interface ProgramPayoutSummary {
  source: PayoutSource;
  totalEarned: number;
  pendingHold: number;
  approvedEarnings: number;
  requestedPayouts: number;
  approvedPayouts: number;
  paidPayouts: number;
  outstandingLiability: number;
}

/**
 * Computes separate financial payout metrics for Affiliate or MLM Commission programs.
 * Pass userId = null for store-wide admin totals, or a specific userId for customer portal totals.
 */
export function calculateProgramPayoutSummary(params: {
  source: PayoutSource;
  commissions: CommissionRecord[];
  payoutRequests: PayoutRequest[];
  userId?: string | null;
}): ProgramPayoutSummary {
  const { source, commissions, payoutRequests, userId } = params;

  const scopedComms = commissions.filter(
    (c) =>
      c.source === source &&
      c.status !== 'reversed' &&
      (!userId || c.beneficiaryId === userId)
  );

  const scopedPayouts = payoutRequests.filter(
    (p) =>
      (p.source ?? 'affiliate') === source &&
      (!userId || p.userId === userId)
  );

  const pendingHold = roundMoney(
    scopedComms.filter((c) => c.status === 'pending').reduce((s, c) => s + c.amount, 0)
  );
  const approvedEarnings = roundMoney(
    scopedComms
      .filter((c) => c.status === 'approved' || c.status === 'paid')
      .reduce((s, c) => s + c.amount, 0)
  );
  const totalEarned = roundMoney(pendingHold + approvedEarnings);

  const requestedPayouts = roundMoney(
    scopedPayouts
      .filter((p) => p.status === 'requested' || p.status === 'pending')
      .reduce((s, p) => s + p.amount, 0)
  );
  const approvedPayouts = roundMoney(
    scopedPayouts.filter((p) => p.status === 'approved').reduce((s, p) => s + p.amount, 0)
  );
  const paidPayouts = roundMoney(
    scopedPayouts.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount, 0)
  );
  const outstandingLiability = roundMoney(requestedPayouts + approvedPayouts);

  return {
    source,
    totalEarned,
    pendingHold,
    approvedEarnings,
    requestedPayouts,
    approvedPayouts,
    paidPayouts,
    outstandingLiability,
  };
}

