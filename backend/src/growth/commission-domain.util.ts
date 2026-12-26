import {
  CommissionPolicy,
  CommissionValueType,
} from '@prisma/client';
import { roundMoney } from '../orders/order-domain.util';

export interface CommissionLineItemInput {
  productId: string;
  quantity: number;
  unitPrice: number;
  total: number;
  categoryIds: string[];
  mlmExcluded: boolean;
  affiliateCommissionOverride?: number | null;
  affiliateCommissionType?: CommissionValueType | null;
}

export interface MlmLevelRule {
  level: number;
  type: CommissionValueType;
  value: number;
  active: boolean;
}

export interface CategoryMlmRuleInput {
  scopeKey: string;
  categoryId: string | null;
  categoryName?: string | null;
  enabled: boolean;
  minOrderAmount: number;
  levels: MlmLevelRule[];
}

export interface CategoryAffiliateRuleInput {
  categoryId: string;
  enabled: boolean;
  type: CommissionValueType;
  value: number;
}

export interface CalculatedCommissionItem {
  beneficiaryId: string;
  source: 'affiliate' | 'mlm';
  level: number | null;
  type: CommissionValueType;
  rateOrAmount: number;
  baseAmount: number;
  amount: number;
  policyApplied: CommissionPolicy;
  categoryId: string | null;
  categoryName: string | null;
}

export interface OrderCommissionCalculationInput {
  orderType: 'retail' | 'wholesale';
  subtotal: number;
  discount: number;
  items: CommissionLineItemInput[];
  affiliateId: string | null;
  affiliatePartnerOverride?: number | null;
  affiliatePartnerType?: CommissionValueType | null;
  sponsorChain: string[]; // [Tier 1, Tier 2, Tier 3...]
  settings: {
    affiliateEnabled: boolean;
    affiliateDefaultRate: number;
    affiliateDefaultCommissionType: CommissionValueType;
    mlmEnabled: boolean;
    mlmMinOrderAmount: number;
    programPolicy: CommissionPolicy;
  };
  globalMlmLevels: MlmLevelRule[];
  categoryMlmRules: CategoryMlmRuleInput[];
  categoryAffiliateRules?: CategoryAffiliateRuleInput[];
  categoryParentMap?: Record<string, string | null>;
}

export function calculateOrderCommissions(
  input: OrderCommissionCalculationInput,
): CalculatedCommissionItem[] {
  const { settings } = input;
  const policy = settings.programPolicy;
  const results: CalculatedCommissionItem[] = [];

  const discountRatio =
    input.subtotal > 0
      ? Math.max(0, (input.subtotal - input.discount) / input.subtotal)
      : 1;

  // 1. Affiliate Commission
  const allowAffiliate =
    settings.affiliateEnabled &&
    Boolean(input.affiliateId) &&
    policy !== CommissionPolicy.mlm_only;

  let affiliateTotal = 0;
  let affiliateBase = 0;
  let effectiveAffType: CommissionValueType =
    settings.affiliateDefaultCommissionType;
  let effectiveAffRate = settings.affiliateDefaultRate;

  if (allowAffiliate && input.affiliateId) {
    const affCatRuleMap = new Map(
      (input.categoryAffiliateRules ?? []).map((r) => [r.categoryId, r]),
    );
    const parentMap = input.categoryParentMap ?? {};

    const matchCategoryAffiliateRule = (
      categoryIds: string[],
    ): CategoryAffiliateRuleInput | null => {
      if (affCatRuleMap.size === 0 || categoryIds.length === 0) return null;
      for (const catId of categoryIds) {
        const direct = affCatRuleMap.get(catId);
        if (direct) return direct;
      }
      for (const catId of categoryIds) {
        const visited = new Set<string>([catId]);
        let parentId = parentMap[catId] ?? null;
        while (parentId && !visited.has(parentId)) {
          visited.add(parentId);
          const parentRule = affCatRuleMap.get(parentId);
          if (parentRule) return parentRule;
          parentId = parentMap[parentId] ?? null;
        }
      }
      return null;
    };

    for (const item of input.items) {
      const netItemAmount = roundMoney(item.total * discountRatio);
      affiliateBase = roundMoney(affiliateBase + netItemAmount);

      // Precedence: Product override -> Category rule -> Partner override -> Store default
      let type: CommissionValueType;
      let val: number;

      if (
        item.affiliateCommissionOverride != null &&
        item.affiliateCommissionOverride >= 0
      ) {
        type = item.affiliateCommissionType ?? CommissionValueType.percentage;
        val = item.affiliateCommissionOverride;
      } else {
        const catRule = matchCategoryAffiliateRule(item.categoryIds);
        if (catRule) {
          if (!catRule.enabled) {
            continue;
          }
          type = catRule.type ?? CommissionValueType.percentage;
          val = Math.max(0, Number(catRule.value) || 0);
        } else if (
          input.affiliatePartnerOverride != null &&
          input.affiliatePartnerOverride >= 0
        ) {
          type = input.affiliatePartnerType ?? CommissionValueType.percentage;
          val = input.affiliatePartnerOverride;
        } else {
          type = settings.affiliateDefaultCommissionType;
          val = settings.affiliateDefaultRate;
        }
      }

      effectiveAffType = type;
      effectiveAffRate = val;

      const lineCommission =
        type === CommissionValueType.fixed
          ? roundMoney(val * item.quantity)
          : roundMoney((netItemAmount * Math.min(100, val)) / 100);

      affiliateTotal = roundMoney(affiliateTotal + lineCommission);
    }

    if (affiliateTotal > 0) {
      results.push({
        beneficiaryId: input.affiliateId,
        source: 'affiliate',
        level: null,
        type: effectiveAffType,
        rateOrAmount: effectiveAffRate,
        baseAmount: affiliateBase,
        amount: affiliateTotal,
        policyApplied: policy,
        categoryId: null,
        categoryName: null,
      });
    }
  }

  // 2. Multi-Tier Referral (MLM) Commissions
  const blockedByAffiliatePriority =
    policy === CommissionPolicy.affiliate_priority && affiliateTotal > 0;
  const allowMlm =
    settings.mlmEnabled &&
    input.sponsorChain.length > 0 &&
    policy !== CommissionPolicy.affiliate_only &&
    !blockedByAffiliatePriority;

  if (!allowMlm) {
    return results;
  }

  const eligibleItems = input.items.filter((i) => !i.mlmExcluded);
  if (eligibleItems.length === 0) {
    return results;
  }

  const eligibleNetSubtotal = roundMoney(
    eligibleItems.reduce((sum, i) => sum + i.total * discountRatio, 0),
  );
  const eligibleQty = eligibleItems.reduce((sum, i) => sum + i.quantity, 0);

  // Wholesale sentinel rule ("__wholesale__") takes precedence on wholesale orders
  if (input.orderType === 'wholesale') {
    const wsRule = input.categoryMlmRules.find(
      (r) => r.scopeKey === '__wholesale__' && r.enabled,
    );
    if (wsRule) {
      if (eligibleNetSubtotal >= wsRule.minOrderAmount) {
        appendMlmTierCommissions({
          results,
          sponsorChain: input.sponsorChain,
          levels: wsRule.levels,
          baseAmount: eligibleNetSubtotal,
          totalQty: eligibleQty,
          policy,
          categoryId: null,
          categoryName: 'Wholesale',
        });
      }
      return results;
    }
  }

  // Per-category MLM rules vs global fallback
  const enabledCatRuleByCatId = new Map<string, CategoryMlmRuleInput>();
  for (const r of input.categoryMlmRules) {
    if (r.enabled && r.categoryId) {
      enabledCatRuleByCatId.set(r.categoryId, r);
    }
  }

  const matchedByCat = new Map<
    string,
    { rule: CategoryMlmRuleInput; netSubtotal: number; qty: number }
  >();
  let fallbackNetSubtotal = 0;
  let fallbackQty = 0;

  for (const item of eligibleItems) {
    const netAmt = roundMoney(item.total * discountRatio);
    const matchedCatId = item.categoryIds.find((cid) =>
      enabledCatRuleByCatId.has(cid),
    );
    if (matchedCatId) {
      const existing = matchedByCat.get(matchedCatId) ?? {
        rule: enabledCatRuleByCatId.get(matchedCatId)!,
        netSubtotal: 0,
        qty: 0,
      };
      existing.netSubtotal = roundMoney(existing.netSubtotal + netAmt);
      existing.qty += item.quantity;
      matchedByCat.set(matchedCatId, existing);
    } else {
      fallbackNetSubtotal = roundMoney(fallbackNetSubtotal + netAmt);
      fallbackQty += item.quantity;
    }
  }

  for (const bucket of matchedByCat.values()) {
    if (bucket.netSubtotal >= bucket.rule.minOrderAmount) {
      appendMlmTierCommissions({
        results,
        sponsorChain: input.sponsorChain,
        levels: bucket.rule.levels,
        baseAmount: bucket.netSubtotal,
        totalQty: bucket.qty,
        policy,
        categoryId: bucket.rule.categoryId,
        categoryName: bucket.rule.categoryName ?? null,
      });
    }
  }

  if (
    fallbackNetSubtotal > 0 &&
    fallbackNetSubtotal >= settings.mlmMinOrderAmount
  ) {
    appendMlmTierCommissions({
      results,
      sponsorChain: input.sponsorChain,
      levels: input.globalMlmLevels,
      baseAmount: fallbackNetSubtotal,
      totalQty: fallbackQty,
      policy,
      categoryId: null,
      categoryName: null,
    });
  }

  return results;
}

function appendMlmTierCommissions(params: {
  results: CalculatedCommissionItem[];
  sponsorChain: string[];
  levels: MlmLevelRule[];
  baseAmount: number;
  totalQty: number;
  policy: CommissionPolicy;
  categoryId: string | null;
  categoryName: string | null;
}) {
  const activeLevels = [...params.levels]
    .filter((l) => l.active && l.value > 0)
    .sort((a, b) => a.level - b.level);

  for (const lvl of activeLevels) {
    const sponsorId = params.sponsorChain[lvl.level - 1];
    if (!sponsorId) continue;

    const amount =
      lvl.type === CommissionValueType.fixed
        ? roundMoney(lvl.value * params.totalQty)
        : roundMoney((params.baseAmount * Math.min(100, lvl.value)) / 100);

    if (amount > 0) {
      params.results.push({
        beneficiaryId: sponsorId,
        source: 'mlm',
        level: lvl.level,
        type: lvl.type,
        rateOrAmount: lvl.value,
        baseAmount: params.baseAmount,
        amount,
        policyApplied: params.policy,
        categoryId: params.categoryId,
        categoryName: params.categoryName,
      });
    }
  }
}

/**
 * 2nd+ Order Loyalty Cashback calculation.
 * Strictly unlocks starting on customerOrderSequence >= 2.
 */
export function calculateLoyaltyCashback(params: {
  enabled: boolean;
  customerOrderSequence: number | null;
  eligibleSubtotal: number;
  type: CommissionValueType;
  value: number;
}): number {
  if (!params.enabled) return 0;
  if (!params.customerOrderSequence || params.customerOrderSequence < 2) {
    return 0;
  }
  if (params.eligibleSubtotal <= 0 || params.value <= 0) return 0;

  if (params.type === CommissionValueType.fixed) {
    return roundMoney(Math.min(params.eligibleSubtotal, params.value));
  }
  return roundMoney(
    (params.eligibleSubtotal * Math.min(100, params.value)) / 100,
  );
}
