import { apiFetch } from './api-client';

export interface BackendCategory {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string;
  featuredImage?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  sortOrder: number;
  visible: boolean;
  isDefault: boolean;
  productCount?: number;
}

export interface BackendShopQueryParams {
  page?: number;
  pageSize?: number;
  category?: string;
  color?: string;
  size?: string;
  search?: string;
  sort?: 'featured' | 'price_asc' | 'price_desc' | 'newest';
  inStockOnly?: boolean;
}

export interface BackendShopCatalogResponse {
  items: unknown[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  activeCategory: { id: string; name: string; slug: string; parentId: string | null } | null;
  childSubcategories: Array<{ id: string; name: string; slug: string }>;
  facets: {
    colors: string[];
    sizes: string[];
  };
}

export async function fetchPublicCategories() {
  return apiFetch<BackendCategory[]>('/api/v1/categories', {
    next: { revalidate: 60, tags: ['catalog'] },
  });
}

export async function fetchShopProducts(params: BackendShopQueryParams = {}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.color && params.color !== 'all') qs.set('color', params.color);
  if (params.size && params.size !== 'all') qs.set('size', params.size);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.sort) qs.set('sort', params.sort);
  if (params.inStockOnly) qs.set('inStockOnly', 'true');

  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch<BackendShopCatalogResponse>(`/api/v1/shop/products${suffix}`, {
    next: { revalidate: 60, tags: ['catalog'] },
  });
}

export async function fetchProductBySlug(slug: string) {
  return apiFetch<unknown>(`/api/v1/products/${encodeURIComponent(slug)}`, {
    next: { revalidate: 60, tags: ['catalog', `product:${slug}`] },
  });
}

export async function triggerCatalogRevalidation(tags: string[] = ['catalog']) {
  return fetch('/api/revalidate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tags }),
  });
}
