import { PaymentMethod } from '@prisma/client';

export interface ProgramWalletBalances {
  affiliate: number;
  mlm: number;
  cashback: number;
}

export interface WalletSourceBreakdown {
  storeCredit: number;
  cashback: number;
  mlm: number;
  affiliate: number;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function normalizeProgramBalances(raw: unknown): ProgramWalletBalances {
  if (!raw || typeof raw !== 'object') {
    return { affiliate: 0, mlm: 0, cashback: 0 };
  }
  const obj = raw as Record<string, unknown>;
  return {
    affiliate: Math.max(0, roundMoney(Number(obj.affiliate ?? 0) || 0)),
    mlm: Math.max(0, roundMoney(Number(obj.mlm ?? 0) || 0)),
    cashback: Math.max(0, roundMoney(Number(obj.cashback ?? 0) || 0)),
  };
}

export function calculateShippingFee(params: {
  discountedSubtotal: number;
  totalQty: number;
  flatShippingFee: number;
  freeShippingThreshold: number;
  freeShippingByQtyEnabled: boolean;
  freeShippingMinQty: number;
}): number {
  if (params.discountedSubtotal <= 0) return 0;

  if (
    params.freeShippingThreshold > 0 &&
    params.discountedSubtotal >= params.freeShippingThreshold
  ) {
    return 0;
  }

  if (
    params.freeShippingByQtyEnabled &&
    params.freeShippingMinQty > 0 &&
    params.totalQty >= params.freeShippingMinQty
  ) {
    return 0;
  }

  return Math.max(0, roundMoney(params.flatShippingFee));
}

export interface WalletCheckoutApplication {
  ok: boolean;
  error?: string;
  effectivePaymentMethod: PaymentMethod;
  effectivePaymentFee: number;
  orderTotal: number;
  walletApplied: number;
  amountDue: number;
  isFullWalletPayment: boolean;
}

export function calculateWalletCheckoutApplication(params: {
  baseOrderTotal: number;
  gatewayFee: number;
  paymentMethod: PaymentMethod;
  useWalletBalance: boolean;
  walletBalance: number;
  hasAccount: boolean;
}): WalletCheckoutApplication {
  const safeBaseTotal = Math.max(0, roundMoney(params.baseOrderTotal));
  const safeGatewayFee = Math.max(0, roundMoney(params.gatewayFee));
  const safeWallet = params.hasAccount
    ? Math.max(0, roundMoney(params.walletBalance))
    : 0;

  if (params.paymentMethod === PaymentMethod.wallet) {
    if (!params.hasAccount) {
      return {
        ok: false,
        error: 'Please sign in to pay with your wallet balance.',
        effectivePaymentMethod: PaymentMethod.wallet,
        effectivePaymentFee: 0,
        orderTotal: safeBaseTotal,
        walletApplied: 0,
        amountDue: safeBaseTotal,
        isFullWalletPayment: false,
      };
    }

    if (safeWallet < safeBaseTotal) {
      return {
        ok: false,
        error: `Insufficient wallet balance (${safeWallet.toFixed(2)} MAD available).`,
        effectivePaymentMethod: PaymentMethod.wallet,
        effectivePaymentFee: 0,
        orderTotal: safeBaseTotal,
        walletApplied: 0,
        amountDue: safeBaseTotal,
        isFullWalletPayment: false,
      };
    }

    return {
      ok: true,
      effectivePaymentMethod: PaymentMethod.wallet,
      effectivePaymentFee: 0,
      orderTotal: safeBaseTotal,
      walletApplied: safeBaseTotal,
      amountDue: 0,
      isFullWalletPayment: true,
    };
  }

  if (
    params.useWalletBalance &&
    params.hasAccount &&
    safeWallet > 0 &&
    safeBaseTotal > 0
  ) {
    if (safeWallet >= safeBaseTotal) {
      return {
        ok: true,
        effectivePaymentMethod: PaymentMethod.wallet,
        effectivePaymentFee: 0,
        orderTotal: safeBaseTotal,
        walletApplied: safeBaseTotal,
        amountDue: 0,
        isFullWalletPayment: true,
      };
    }

    const totalWithFee = roundMoney(safeBaseTotal + safeGatewayFee);
    const walletApplied = Math.min(safeWallet, totalWithFee);
    return {
      ok: true,
      effectivePaymentMethod: params.paymentMethod,
      effectivePaymentFee: safeGatewayFee,
      orderTotal: totalWithFee,
      walletApplied,
      amountDue: roundMoney(Math.max(0, totalWithFee - walletApplied)),
      isFullWalletPayment: false,
    };
  }

  const totalWithFee = roundMoney(safeBaseTotal + safeGatewayFee);
  return {
    ok: true,
    effectivePaymentMethod: params.paymentMethod,
    effectivePaymentFee: safeGatewayFee,
    orderTotal: totalWithFee,
    walletApplied: 0,
    amountDue: totalWithFee,
    isFullWalletPayment: false,
  };
}

/**
 * Combined Shop with Wallet deterministic waterfall deduction:
 * 1. Store Credit (walletBalance - sum(programBalances))
 * 2. Cashback
 * 3. Referral (MLM)
 * 4. Affiliate
 */
export function deductCombinedWalletWaterfall(
  currentWalletBalance: number,
  currentProgramBalances: ProgramWalletBalances,
  amountToDeduct: number,
): {
  nextWalletBalance: number;
  nextProgramBalances: ProgramWalletBalances;
  breakdown: WalletSourceBreakdown;
} {
  const safeTotal = Math.max(0, roundMoney(currentWalletBalance));
  const pb = {
    affiliate: Math.max(0, roundMoney(currentProgramBalances.affiliate)),
    mlm: Math.max(0, roundMoney(currentProgramBalances.mlm)),
    cashback: Math.max(0, roundMoney(currentProgramBalances.cashback)),
  };

  const programSum = roundMoney(pb.affiliate + pb.mlm + pb.cashback);
  const storeCreditAvail = Math.max(0, roundMoney(safeTotal - programSum));

  let remaining = Math.min(safeTotal, Math.max(0, roundMoney(amountToDeduct)));

  const fromStoreCredit = Math.min(storeCreditAvail, remaining);
  remaining = roundMoney(remaining - fromStoreCredit);

  const fromCashback = Math.min(pb.cashback, remaining);
  remaining = roundMoney(remaining - fromCashback);

  const fromMlm = Math.min(pb.mlm, remaining);
  remaining = roundMoney(remaining - fromMlm);

  const fromAffiliate = Math.min(pb.affiliate, remaining);
  remaining = roundMoney(remaining - fromAffiliate);

  const totalDeducted = roundMoney(
    fromStoreCredit + fromCashback + fromMlm + fromAffiliate,
  );

  return {
    nextWalletBalance: Math.max(0, roundMoney(safeTotal - totalDeducted)),
    nextProgramBalances: {
      cashback: Math.max(0, roundMoney(pb.cashback - fromCashback)),
      mlm: Math.max(0, roundMoney(pb.mlm - fromMlm)),
      affiliate: Math.max(0, roundMoney(pb.affiliate - fromAffiliate)),
    },
    breakdown: {
      storeCredit: roundMoney(fromStoreCredit),
      cashback: roundMoney(fromCashback),
      mlm: roundMoney(fromMlm),
      affiliate: roundMoney(fromAffiliate),
    },
  };
}

/**
 * Restores every dirham back to its exact origin program bucket on order cancel/refund.
 */
export function restoreWalletBucketsFromBreakdown(
  currentWalletBalance: number,
  currentProgramBalances: ProgramWalletBalances,
  breakdown: WalletSourceBreakdown,
): {
  nextWalletBalance: number;
  nextProgramBalances: ProgramWalletBalances;
  totalRestored: number;
} {
  const addStore = Math.max(0, roundMoney(breakdown.storeCredit || 0));
  const addCashback = Math.max(0, roundMoney(breakdown.cashback || 0));
  const addMlm = Math.max(0, roundMoney(breakdown.mlm || 0));
  const addAffiliate = Math.max(0, roundMoney(breakdown.affiliate || 0));
  const totalRestored = roundMoney(addStore + addCashback + addMlm + addAffiliate);

  return {
    nextWalletBalance: roundMoney(currentWalletBalance + totalRestored),
    nextProgramBalances: {
      cashback: roundMoney(currentProgramBalances.cashback + addCashback),
      mlm: roundMoney(currentProgramBalances.mlm + addMlm),
      affiliate: roundMoney(currentProgramBalances.affiliate + addAffiliate),
    },
    totalRestored,
  };
}
