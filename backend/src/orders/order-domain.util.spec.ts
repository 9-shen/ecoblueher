import { PaymentMethod } from '@prisma/client';
import {
  calculateShippingFee,
  calculateWalletCheckoutApplication,
  deductCombinedWalletWaterfall,
  restoreWalletBucketsFromBreakdown,
} from './order-domain.util';

describe('Order & Wallet Domain Utilities (Phase 4)', () => {
  it('applies free shipping by amount threshold or quantity threshold', () => {
    expect(
      calculateShippingFee({
        discountedSubtotal: 600,
        totalQty: 1,
        flatShippingFee: 45,
        freeShippingThreshold: 500,
        freeShippingByQtyEnabled: false,
        freeShippingMinQty: 3,
      }),
    ).toBe(0);

    expect(
      calculateShippingFee({
        discountedSubtotal: 200,
        totalQty: 3,
        flatShippingFee: 45,
        freeShippingThreshold: 0,
        freeShippingByQtyEnabled: true,
        freeShippingMinQty: 3,
      }),
    ).toBe(0);

    expect(
      calculateShippingFee({
        discountedSubtotal: 200,
        totalQty: 2,
        flatShippingFee: 45,
        freeShippingThreshold: 0,
        freeShippingByQtyEnabled: true,
        freeShippingMinQty: 3,
      }),
    ).toBe(45);
  });

  it('blocks guests from paying with wallet and waives gateway fee on 100% wallet pay', () => {
    const guestAttempt = calculateWalletCheckoutApplication({
      baseOrderTotal: 300,
      gatewayFee: 15,
      paymentMethod: PaymentMethod.wallet,
      useWalletBalance: true,
      walletBalance: 500,
      hasAccount: false,
    });
    expect(guestAttempt.ok).toBe(false);

    const fullWallet = calculateWalletCheckoutApplication({
      baseOrderTotal: 300,
      gatewayFee: 15,
      paymentMethod: PaymentMethod.cod,
      useWalletBalance: true,
      walletBalance: 500,
      hasAccount: true,
    });
    expect(fullWallet.ok).toBe(true);
    expect(fullWallet.effectivePaymentMethod).toBe(PaymentMethod.wallet);
    expect(fullWallet.effectivePaymentFee).toBe(0);
    expect(fullWallet.walletApplied).toBe(300);
    expect(fullWallet.amountDue).toBe(0);
  });

  it('deducts combined wallet in exact waterfall order and restores buckets identically', () => {
    // Total = 400 MAD: Store Credit 50, Cashback 70, MLM 100, Affiliate 180
    const initialWallet = 400;
    const initialPrograms = { cashback: 70, mlm: 100, affiliate: 180 };

    const deducted = deductCombinedWalletWaterfall(
      initialWallet,
      initialPrograms,
      250,
    );

    // 50 storeCredit + 70 cashback + 100 mlm + 30 affiliate = 250
    expect(deducted.breakdown).toEqual({
      storeCredit: 50,
      cashback: 70,
      mlm: 100,
      affiliate: 30,
    });
    expect(deducted.nextWalletBalance).toBe(150);
    expect(deducted.nextProgramBalances).toEqual({
      cashback: 0,
      mlm: 0,
      affiliate: 150,
    });

    // Exact refund restoration
    const restored = restoreWalletBucketsFromBreakdown(
      deducted.nextWalletBalance,
      deducted.nextProgramBalances,
      deducted.breakdown,
    );
    expect(restored.nextWalletBalance).toBe(initialWallet);
    expect(restored.nextProgramBalances).toEqual(initialPrograms);
    expect(restored.totalRestored).toBe(250);
  });
});
