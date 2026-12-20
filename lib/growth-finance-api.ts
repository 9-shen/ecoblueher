import { apiFetch } from './api-client';
import type { PayoutMethod, PayoutSource, PayoutStatus } from './types';

export interface BackendEarningsSummary {
  combinedWalletBalance: number;
  programs: {
    affiliate: { available: number; pending: number; paidOut: number };
    mlm: { available: number; pending: number; paidOut: number };
    cashback: { available: number; pending: number; paidOut: number };
  };
}

export async function fetchMyEarningsSummary() {
  return apiFetch<BackendEarningsSummary>('/api/v1/growth/earnings', {
    cache: 'no-store',
  });
}

export async function fetchMyNetworkTree() {
  return apiFetch<unknown[]>('/api/v1/growth/network', {
    cache: 'no-store',
  });
}

export async function fetchMyWalletTransactions(page = 1, pageSize = 25) {
  return apiFetch<unknown>(
    `/api/v1/wallet/transactions?page=${page}&pageSize=${pageSize}`,
    { cache: 'no-store' },
  );
}

export async function requestProgramPayout(payload: {
  source: PayoutSource;
  amount: number;
  method: PayoutMethod;
  accountDetails: string;
}) {
  return apiFetch<unknown>('/api/v1/payouts', {
    method: 'POST',
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
}

export async function updateAdminPayoutStatus(
  payoutId: string,
  status: PayoutStatus,
) {
  return apiFetch<unknown>(
    `/api/v1/admin/payouts/${encodeURIComponent(payoutId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
      cache: 'no-store',
    },
  );
}
