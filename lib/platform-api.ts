import { apiFetch } from './api-client';

export interface BackendExchangeRates {
  base: 'MAD';
  rates: {
    MAD: 1;
    EUR: number;
    USD: number;
  };
  provider: string;
  cached: boolean;
  fetchedAt: string;
}

export async function fetchStorefrontCms() {
  return apiFetch<{
    slides: unknown[];
    homepageBlocks: unknown[];
    storeName: string;
    storefrontTheme: Record<string, unknown> | null;
    shopMegaMenu: Record<string, unknown> | null;
  }>('/api/v1/cms/storefront', {
    next: { revalidate: 60, tags: ['cms'] },
  });
}

export async function fetchPublicStoreSettings() {
  return apiFetch<Record<string, unknown>>('/api/v1/settings/public', {
    next: { revalidate: 60, tags: ['settings'] },
  });
}

export async function fetchLiveExchangeRates() {
  return apiFetch<BackendExchangeRates>('/api/v1/exchange-rates', {
    next: { revalidate: 900 },
  });
}

export async function submitContactInquiry(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}) {
  return apiFetch<unknown>('/api/v1/cms/contact', {
    method: 'POST',
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
}

export async function fetchAdminReportsOverview() {
  return apiFetch<Record<string, unknown>>('/api/v1/admin/reports/overview', {
    cache: 'no-store',
  });
}

export async function fetchLiveDatabaseCounts() {
  return apiFetch<{
    tables: number;
    totalRows: number;
    counts: Record<string, number>;
  }>('/api/v1/admin/reports/db-counts', {
    cache: 'no-store',
  });
}
