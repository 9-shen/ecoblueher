import { CommissionPolicy, CommissionValueType } from '@prisma/client';
import {
  calculateLoyaltyCashback,
  calculateOrderCommissions,
} from './commission-domain.util';

describe('Commission & Cashback Domain Engine (Phase 5)', () => {
  const baseInput = {
    orderType: 'retail' as const,
    subtotal: 500,
    discount: 0,
    items: [
      {
        productId: 'p-1',
        quantity: 2,
        unitPrice: 250,
        total: 500,
        categoryIds: ['cat-1'],
        mlmExcluded: false,
      },
    ],
    affiliateId: 'u-aff',
    sponsorChain: ['u-t1', 'u-t2'],
    settings: {
      affiliateEnabled: true,
      affiliateDefaultRate: 10,
      affiliateDefaultCommissionType: CommissionValueType.percentage,
      mlmEnabled: true,
      mlmMinOrderAmount: 100,
      programPolicy: CommissionPolicy.stack,
    },
    globalMlmLevels: [
      { level: 1, type: CommissionValueType.percentage, value: 5, active: true },
      { level: 2, type: CommissionValueType.percentage, value: 3, active: true },
    ],
    categoryMlmRules: [],
  };

  it('stacks Affiliate and Multi-Tier MLM under stack policy', () => {
    const res = calculateOrderCommissions(baseInput);
    expect(res).toHaveLength(3);
    expect(res.find((r) => r.source === 'affiliate')?.amount).toBe(50);
    expect(res.find((r) => r.source === 'mlm' && r.level === 1)?.amount).toBe(25);
    expect(res.find((r) => r.source === 'mlm' && r.level === 2)?.amount).toBe(15);
  });

  it('skips MLM when Affiliate fires under affiliate_priority policy', () => {
    const res = calculateOrderCommissions({
      ...baseInput,
      settings: {
        ...baseInput.settings,
        programPolicy: CommissionPolicy.affiliate_priority,
      },
    });
    expect(res).toHaveLength(1);
    expect(res[0].source).toBe('affiliate');
  });

  it('enforces mlm_only and affiliate_only policies', () => {
    const mlmOnly = calculateOrderCommissions({
      ...baseInput,
      settings: { ...baseInput.settings, programPolicy: CommissionPolicy.mlm_only },
    });
    expect(mlmOnly.every((r) => r.source === 'mlm')).toBe(true);

    const affOnly = calculateOrderCommissions({
      ...baseInput,
      settings: {
        ...baseInput.settings,
        programPolicy: CommissionPolicy.affiliate_only,
      },
    });
    expect(affOnly.every((r) => r.source === 'affiliate')).toBe(true);
  });

  it('resolves Affiliate precedence: Product fixed override -> Partner -> Store default', () => {
    const res = calculateOrderCommissions({
      ...baseInput,
      affiliatePartnerOverride: 15,
      affiliatePartnerType: CommissionValueType.percentage,
      items: [
        {
          ...baseInput.items[0],
          quantity: 3,
          affiliateCommissionOverride: 20,
          affiliateCommissionType: CommissionValueType.fixed,
        },
      ],
      settings: {
        ...baseInput.settings,
        programPolicy: CommissionPolicy.affiliate_only,
      },
    });
    expect(res[0].amount).toBe(60); // 20 MAD/unit * 3 units
  });

  it('applies Category Affiliate rules (percentage, fixed, and disabled) with Product > Category > Partner > Default precedence', () => {
    const fixedCatRes = calculateOrderCommissions({
      ...baseInput,
      affiliatePartnerOverride: 15,
      affiliatePartnerType: CommissionValueType.percentage,
      categoryAffiliateRules: [
        {
          categoryId: 'cat-1',
          enabled: true,
          type: CommissionValueType.fixed,
          value: 35,
        },
      ],
      settings: {
        ...baseInput.settings,
        programPolicy: CommissionPolicy.affiliate_only,
      },
    });
    expect(fixedCatRes).toHaveLength(1);
    expect(fixedCatRes[0].amount).toBe(70); // 35 MAD/unit * 2 qty

    const disabledCatRes = calculateOrderCommissions({
      ...baseInput,
      categoryAffiliateRules: [
        {
          categoryId: 'cat-1',
          enabled: false,
          type: CommissionValueType.percentage,
          value: 20,
        },
      ],
      settings: {
        ...baseInput.settings,
        programPolicy: CommissionPolicy.affiliate_only,
      },
    });
    expect(disabledCatRes).toHaveLength(0);
  });

  it('applies __wholesale__ sentinel MLM rule on wholesale orders', () => {
    const res = calculateOrderCommissions({
      ...baseInput,
      orderType: 'wholesale',
      settings: { ...baseInput.settings, programPolicy: CommissionPolicy.mlm_only },
      categoryMlmRules: [
        {
          scopeKey: '__wholesale__',
          categoryId: null,
          enabled: true,
          minOrderAmount: 200,
          levels: [
            { level: 1, type: CommissionValueType.fixed, value: 12, active: true },
          ],
        },
      ],
    });
    expect(res).toHaveLength(1);
    expect(res[0].categoryName).toBe('Wholesale');
    expect(res[0].amount).toBe(24); // 12 MAD/unit * 2 qty
  });

  it('unlocks loyalty cashback strictly starting on 2nd+ qualifying order', () => {
    expect(
      calculateLoyaltyCashback({
        enabled: true,
        customerOrderSequence: 1,
        eligibleSubtotal: 500,
        type: CommissionValueType.fixed,
        value: 5,
      }),
    ).toBe(0);

    expect(
      calculateLoyaltyCashback({
        enabled: true,
        customerOrderSequence: 2,
        eligibleSubtotal: 500,
        type: CommissionValueType.fixed,
        value: 5,
      }),
    ).toBe(5);
  });
});
