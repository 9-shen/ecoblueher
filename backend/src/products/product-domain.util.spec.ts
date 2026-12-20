import { ProductType } from '@prisma/client';
import {
  computeNormalizedProductSummary,
  generateVariationCombinations,
  MAX_GENERATED_VARIATIONS,
  sanitizeRichHtml,
} from './product-domain.util';

describe('Product Domain Utilities (Phase 3)', () => {
  it('sanitizes XSS payloads from rich HTML descriptions', () => {
    const dirty =
      '<p onclick="alert(1)">Hello</p><script>evil()</script><a href="javascript:alert(2)">Click</a><iframe src="https://bad.test"></iframe>';
    const clean = sanitizeRichHtml(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<iframe');
    expect(clean).not.toContain('onclick=');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('<p>Hello</p>');
  });

  it('generates Cartesian variations while preserving existing SKU/price/stock overrides', () => {
    const result = generateVariationCombinations({
      baseSku: 'EBH-TUN',
      attributes: [
        { name: 'Color', values: ['Terracotta', 'Atlas Teal'] },
        { name: 'Size', values: ['S', 'M'] },
      ],
      existingVariations: [
        {
          id: 'var-existing-1',
          sku: 'CUSTOM-SKU-TERR-M',
          attributes: { size: 'M', color: 'Terracotta' },
          regularPrice: 520,
          salePrice: 440,
          wholesalePrice: 310,
          stockQty: 12,
          image: '/custom.jpg',
          enabled: true,
        },
      ],
      defaultRegularPrice: 450,
    });

    expect(result).toHaveLength(4);
    const preserved = result.find(
      (v) => v.attributes.Color === 'Terracotta' && v.attributes.Size === 'M',
    );
    expect(preserved?.id).toBe('var-existing-1');
    expect(preserved?.sku).toBe('CUSTOM-SKU-TERR-M');
    expect(preserved?.regularPrice).toBe(520);
    expect(preserved?.stockQty).toBe(12);
    expect(preserved?.image).toBe('/custom.jpg');
  });

  it('caps generated combinations at MAX_GENERATED_VARIATIONS (64)', () => {
    const result = generateVariationCombinations({
      baseSku: 'BIG',
      attributes: [
        { name: 'Color', values: ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10'] },
        { name: 'Size', values: ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10'] },
      ],
      existingVariations: [],
      defaultRegularPrice: 100,
    });

    expect(result).toHaveLength(MAX_GENERATED_VARIATIONS);
  });

  it('normalizes variable product parent stock sum and cheapest enabled price', () => {
    const summary = computeNormalizedProductSummary({
      productType: ProductType.variable,
      regularPrice: 999,
      salePrice: null,
      stockQty: 0,
      variations: [
        { regularPrice: 500, salePrice: null, stockQty: 4, enabled: true },
        { regularPrice: 480, salePrice: 390, stockQty: 6, enabled: true },
        { regularPrice: 100, salePrice: null, stockQty: 99, enabled: false },
      ],
    });

    expect(summary.stockQty).toBe(10); // only enabled variations counted
    expect(summary.regularPrice).toBe(480);
    expect(summary.salePrice).toBe(390);
  });
});
