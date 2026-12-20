import { AttributeDisplayType, ProductType } from '@prisma/client';
import { randomBytes } from 'crypto';

export const MAX_GENERATED_VARIATIONS = 64;

export interface AttributeInputLike {
  name: string;
  values: string[];
  usedForVariations?: boolean;
  displayType?: AttributeDisplayType;
  swatches?: Record<string, string> | null;
}

export interface VariationLike {
  id?: string;
  sku: string;
  attributes: Record<string, string>;
  regularPrice: number;
  salePrice?: number | null;
  wholesalePrice?: number | null;
  stockQty: number;
  image?: string | null;
  enabled: boolean;
}

/**
 * Server-side HTML sanitization preventing stored XSS in rich product descriptions.
 */
export function sanitizeRichHtml(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<\s*(script|iframe|object|embed|style|form|input|button|meta|link)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|style|form|input|button|meta|link)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*(javascript|vbscript|data:text\/html):[^"']*\2/gi, '$1="#"')
    .trim();
}

export function normalizeAttributeKey(attrs: Record<string, string>): string {
  return Object.keys(attrs)
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
    .map((k) => `${k.trim().toLowerCase()}=${String(attrs[k] ?? '').trim().toLowerCase()}`)
    .join('|');
}

export function inferAttributeDisplayType(
  name: string,
  explicit?: AttributeDisplayType,
): AttributeDisplayType {
  if (explicit) return explicit;
  const n = name.trim().toLowerCase();
  if (
    n.includes('color') ||
    n.includes('colour') ||
    n.includes('finish') ||
    n.includes('glaze') ||
    n.includes('shade') ||
    n.includes('tone')
  ) {
    return AttributeDisplayType.color;
  }
  if (
    n.includes('size') ||
    n.includes('height') ||
    n.includes('dimension') ||
    n.includes('fit') ||
    n.includes('length')
  ) {
    return AttributeDisplayType.size;
  }
  return AttributeDisplayType.select;
}

/**
 * Generates Cartesian variation combinations (up to 64), preserving existing
 * SKU, prices, wholesale price, stock, image, and enabled overrides by normalized key.
 */
export function generateVariationCombinations(params: {
  baseSku: string;
  attributes: AttributeInputLike[];
  existingVariations: VariationLike[];
  defaultRegularPrice: number;
  defaultSalePrice?: number | null;
  defaultWholesalePrice?: number | null;
}): VariationLike[] {
  const activeAxes = params.attributes
    .filter((a) => a.usedForVariations !== false)
    .map((a) => ({
      name: a.name.trim(),
      values: Array.from(new Set(a.values.map((v) => v.trim()).filter(Boolean))),
    }))
    .filter((a) => a.name.length > 0 && a.values.length > 0);

  if (activeAxes.length === 0) return [];

  const existingMap = new Map<string, VariationLike>();
  for (const v of params.existingVariations) {
    existingMap.set(normalizeAttributeKey(v.attributes), v);
  }

  let combos: Array<Record<string, string>> = [{}];
  for (const axis of activeAxes) {
    const next: Array<Record<string, string>> = [];
    for (const prefix of combos) {
      for (const val of axis.values) {
        if (next.length >= MAX_GENERATED_VARIATIONS) break;
        next.push({ ...prefix, [axis.name]: val });
      }
      if (next.length >= MAX_GENERATED_VARIATIONS) break;
    }
    combos = next;
  }

  return combos.map((attrs, idx) => {
    const key = normalizeAttributeKey(attrs);
    const existing = existingMap.get(key);
    if (existing) {
      return {
        ...existing,
        attributes: attrs,
      };
    }

    const skuTokens = Object.values(attrs)
      .map((val) => val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))
      .filter(Boolean)
      .join('-');

    return {
      id: `var-${randomBytes(5).toString('hex')}`,
      sku: `${params.baseSku}-${skuTokens || idx + 1}`,
      attributes: attrs,
      regularPrice: params.defaultRegularPrice,
      salePrice: params.defaultSalePrice ?? null,
      wholesalePrice: params.defaultWholesalePrice ?? null,
      stockQty: 0,
      image: null,
      enabled: true,
    };
  });
}

/**
 * Recalculates parent product summary fields (stockQty, regularPrice, salePrice)
 * from enabled variations when productType === 'variable'.
 */
export function computeNormalizedProductSummary(params: {
  productType: ProductType;
  regularPrice: number;
  salePrice: number | null;
  stockQty: number;
  variations: Array<{
    regularPrice: number;
    salePrice: number | null;
    stockQty: number;
    enabled: boolean;
  }>;
}): {
  regularPrice: number;
  salePrice: number | null;
  stockQty: number;
} {
  if (params.productType !== ProductType.variable || params.variations.length === 0) {
    return {
      regularPrice: params.regularPrice,
      salePrice: params.salePrice,
      stockQty: Math.max(0, Math.floor(params.stockQty)),
    };
  }

  const enabled = params.variations.filter((v) => v.enabled);
  const pool = enabled.length > 0 ? enabled : params.variations;

  const totalStock = pool.reduce((sum, v) => sum + Math.max(0, Math.floor(v.stockQty)), 0);

  let cheapest = pool[0];
  let cheapestEffective =
    cheapest.salePrice != null && cheapest.salePrice > 0
      ? cheapest.salePrice
      : cheapest.regularPrice;

  for (const v of pool.slice(1)) {
    const eff = v.salePrice != null && v.salePrice > 0 ? v.salePrice : v.regularPrice;
    if (eff < cheapestEffective) {
      cheapest = v;
      cheapestEffective = eff;
    }
  }

  return {
    regularPrice: cheapest.regularPrice,
    salePrice: cheapest.salePrice,
    stockQty: totalStock,
  };
}
