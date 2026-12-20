import { apiFetch } from './api-client';
import type { Address, AffiliateStatus, PayoutPreference, UserRole } from './types';

export interface BackendUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: 'active' | 'suspended';
  referralCode: string;
  sponsorId: string | null;
  affiliateStatus: AffiliateStatus;
  affiliateCommissionOverride?: string | number | null;
  affiliateCommissionType?: 'percentage' | 'fixed' | null;
  walletBalance: string | number;
  programBalances?: { affiliate: number; mlm: number; cashback: number } | null;
  createdAt: string;
  addresses?: Address[];
  payoutPreference?: PayoutPreference | null;
}

export async function loginWithApi(email: string, password: string) {
  return apiFetch<{ user: BackendUser }>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function registerWithApi(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  referralCode?: string;
}) {
  return apiFetch<{ user: BackendUser }>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function refreshSessionWithApi() {
  return apiFetch<{ user: BackendUser }>('/api/v1/auth/refresh', {
    method: 'POST',
  });
}

export async function logoutWithApi() {
  return apiFetch<{ ok: boolean }>('/api/v1/auth/logout', {
    method: 'POST',
  });
}

export async function getMeWithApi() {
  return apiFetch<{ user: BackendUser }>('/api/v1/auth/me', {
    method: 'GET',
    cache: 'no-store',
  });
}
