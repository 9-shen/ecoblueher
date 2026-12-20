import { NextRequest, NextResponse } from 'next/server';
import { getApiBaseUrl } from '@/lib/api-client';
import {
  normalizeShopCatalogQuery,
  parseShopSearchParams,
  queryShopCatalog,
  type ShopCatalogQueryParams,
} from '@/lib/shop-catalog-query';
import type { Category, Product } from '@/lib/types';

async function fetchLiveDataset(): Promise<{ products: Product[]; categories: Category[] }> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/api/v1/bootstrap`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    return { products: [], categories: [] };
  }
  const data = (await res.json()) as {
    state?: { products?: Product[]; categories?: Category[] };
  };
  return {
    products: Array.isArray(data?.state?.products) ? data.state.products : [],
    categories: Array.isArray(data?.state?.categories) ? data.state.categories : [],
  };
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const query = parseShopSearchParams(url.searchParams);
  const { products, categories } = await fetchLiveDataset();
  const result = queryShopCatalog(products, categories, query);
  return NextResponse.json({ result });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      query?: ShopCatalogQueryParams;
    };

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const { products, categories } = await fetchLiveDataset();
    const query = normalizeShopCatalogQuery(body.query ?? {});
    const result = queryShopCatalog(products, categories, query);

    return NextResponse.json({ result });
  } catch {
    return NextResponse.json({ error: 'Invalid query request body' }, { status: 400 });
  }
}
