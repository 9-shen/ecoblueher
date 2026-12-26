'use client';

import React, { useMemo, useState } from 'react';
import {
  Calculator,
  FolderTree,
  Package,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import {
  formatAffiliateCommissionLabel,
  formatMoney,
  getAffiliateDefaultCommissionType,
  getEffectiveProductPrice,
  removeCategoryAffiliateRule,
  resolveProductAffiliateRule,
  upsertCategoryAffiliateRule,
} from '@/lib/commission-engine';
import { mergeStorefrontTheme } from '@/lib/storefront-theme';
import { useApp } from '@/lib/store';
import type { CommissionValueType } from '@/lib/types';

const GLOBAL_SCOPE = '__global__';

export function AffiliateCommissionRulesPanel() {
  const { state, currency, updateSettings, saveProduct, showToast } = useApp();

  const [mode, setMode] = useState<'category' | 'product'>('category');

  // --- Category Rules State ---
  const savedCategoryRules = useMemo(
    () =>
      state.settings.categoryAffiliateRules ??
      state.settings.storefrontTheme?.affiliateCategoryRules ??
      [],
    [state.settings.categoryAffiliateRules, state.settings.storefrontTheme]
  );

  const ruleByCategoryId = useMemo(
    () => new Map(savedCategoryRules.map((r) => [r.categoryId, r])),
    [savedCategoryRules]
  );

  const categoryById = useMemo(
    () => new Map(state.categories.map((c) => [c.id, c])),
    [state.categories]
  );

  const orderedCategories = useMemo(() => {
    const nonDefault = state.categories.filter((c) => !c.isDefault);
    const roots = nonDefault
      .filter((c) => !c.parentId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    const list: { id: string; label: string; isChild: boolean }[] = [];
    for (const root of roots) {
      list.push({ id: root.id, label: root.name, isChild: false });
      const children = nonDefault
        .filter((c) => c.parentId === root.id)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      for (const child of children) {
        list.push({ id: child.id, label: `${root.name} › ${child.name}`, isChild: true });
      }
    }
    const seen = new Set(list.map((i) => i.id));
    for (const cat of nonDefault) {
      if (!seen.has(cat.id)) {
        list.push({ id: cat.id, label: cat.name, isChild: Boolean(cat.parentId) });
      }
    }
    return list;
  }, [state.categories]);

  const [selectedCatId, setSelectedCatId] = useState<string>(GLOBAL_SCOPE);
  const [catEnabled, setCatEnabled] = useState<boolean>(state.settings.affiliateEnabled);
  const [catType, setCatType] = useState<CommissionValueType>(() =>
    getAffiliateDefaultCommissionType(state.settings)
  );
  const [catValue, setCatValue] = useState<string>(String(state.settings.affiliateDefaultRate));

  const loadCategoryIntoEditor = (nextId: string) => {
    setSelectedCatId(nextId);
    if (nextId === GLOBAL_SCOPE) {
      setCatEnabled(state.settings.affiliateEnabled);
      setCatType(getAffiliateDefaultCommissionType(state.settings));
      setCatValue(String(state.settings.affiliateDefaultRate));
      return;
    }
    const existing = ruleByCategoryId.get(nextId);
    if (existing) {
      setCatEnabled(existing.enabled);
      setCatType(existing.type);
      setCatValue(String(existing.value));
    } else {
      setCatEnabled(true);
      setCatType(getAffiliateDefaultCommissionType(state.settings));
      setCatValue(String(state.settings.affiliateDefaultRate));
    }
  };

  const persistCategoryRules = (
    nextRules: typeof savedCategoryRules,
    extraSettings?: Partial<typeof state.settings>
  ) => {
    const mergedTheme = {
      ...mergeStorefrontTheme(state.settings.storefrontTheme),
      affiliateCategoryRules: nextRules,
    };
    updateSettings({
      ...extraSettings,
      categoryAffiliateRules: nextRules,
      storefrontTheme: mergedTheme,
    });
  };

  const handleSaveCategoryRule = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(catValue);
    const sanitized = Number.isFinite(parsed)
      ? Math.max(0, catType === 'percentage' ? Math.min(100, parsed) : parsed)
      : 0;

    if (selectedCatId === GLOBAL_SCOPE) {
      updateSettings({
        affiliateEnabled: catEnabled,
        affiliateDefaultCommissionType: catType,
        affiliateDefaultRate: sanitized,
      });
      return;
    }

    const nextRules = upsertCategoryAffiliateRule(savedCategoryRules, {
      categoryId: selectedCatId,
      enabled: catEnabled,
      type: catType,
      value: sanitized,
    });
    persistCategoryRules(nextRules);
  };

  const handleRemoveCategoryRule = (categoryId: string) => {
    const nextRules = removeCategoryAffiliateRule(savedCategoryRules, categoryId);
    persistCategoryRules(nextRules);
    if (selectedCatId === categoryId) {
      setCatEnabled(true);
      setCatType(getAffiliateDefaultCommissionType(state.settings));
      setCatValue(String(state.settings.affiliateDefaultRate));
    }
  };

  // --- Specific Product Override State ---
  const [productSearch, setProductSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string>(
    () => state.products[0]?.id ?? ''
  );
  const selectedProduct = useMemo(
    () => state.products.find((p) => p.id === selectedProductId) ?? state.products[0] ?? null,
    [state.products, selectedProductId]
  );

  const [prodType, setProdType] = useState<CommissionValueType>(
    () =>
      selectedProduct?.affiliateCommissionType ??
      getAffiliateDefaultCommissionType(state.settings)
  );
  const [prodValue, setProdValue] = useState<string>(() =>
    selectedProduct?.affiliateCommissionOverride != null
      ? String(selectedProduct.affiliateCommissionOverride)
      : String(state.settings.affiliateDefaultRate)
  );
  const [savingProduct, setSavingProduct] = useState(false);

  const loadProductIntoEditor = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = state.products.find((p) => p.id === prodId);
    if (!prod) return;
    if (prod.affiliateCommissionOverride != null) {
      setProdType(prod.affiliateCommissionType ?? 'percentage');
      setProdValue(String(prod.affiliateCommissionOverride));
    } else {
      setProdType(getAffiliateDefaultCommissionType(state.settings));
      setProdValue(String(state.settings.affiliateDefaultRate));
    }
  };

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return state.products;
    return state.products.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }, [state.products, productSearch]);

  const productsWithOverrides = useMemo(
    () => state.products.filter((p) => p.affiliateCommissionOverride != null),
    [state.products]
  );

  const persistProductAffiliateOverride = async (
    productId: string,
    overrideVal: number | null,
    overrideType: CommissionValueType
  ) => {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) return;
    setSavingProduct(true);
    try {
      await apiFetch(`/api/v1/admin/products/${encodeURIComponent(productId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          affiliateCommissionOverride: overrideVal,
          affiliateCommissionType: overrideType,
        }),
      });
      saveProduct({
        ...prod,
        affiliateCommissionOverride: overrideVal ?? undefined,
        affiliateCommissionType: overrideType,
      });
      showToast(
        overrideVal == null
          ? `Cleared affiliate override for "${prod.title}"`
          : `Saved ${formatAffiliateCommissionLabel(overrideVal, overrideType, currency)} affiliate rule for "${prod.title}"`,
        'success'
      );
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save product affiliate override',
        'error'
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const handleSaveProductOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    const parsed = Number(prodValue);
    if (!Number.isFinite(parsed) || parsed < 0) {
      showToast('Enter a valid commission amount (0 or greater)', 'error');
      return;
    }
    const sanitized = prodType === 'percentage' ? Math.min(100, parsed) : parsed;
    await persistProductAffiliateOverride(selectedProduct.id, sanitized, prodType);
  };

  // --- Live Simulator State ---
  const [simProductId, setSimProductId] = useState<string>(() => state.products[0]?.id ?? '');
  const [simQty, setSimQty] = useState<string>('1');
  const [simPartnerId, setSimPartnerId] = useState<string>('__none__');

  const approvedPartners = useMemo(
    () => state.users.filter((u) => u.affiliateStatus === 'approved'),
    [state.users]
  );

  const simProduct = useMemo(
    () => state.products.find((p) => p.id === simProductId) ?? state.products[0] ?? null,
    [state.products, simProductId]
  );

  const simPartner = useMemo(
    () =>
      simPartnerId === '__none__'
        ? null
        : approvedPartners.find((u) => u.id === simPartnerId) ?? null,
    [approvedPartners, simPartnerId]
  );

  const simResult = useMemo(() => {
    const qty = Math.max(1, Math.floor(Number(simQty) || 1));
    const unitPrice = simProduct ? getEffectiveProductPrice(simProduct) : 0;
    const subtotal = unitPrice * qty;
    const resolved = resolveProductAffiliateRule({
      product: simProduct,
      categories: state.categories,
      categoryAffiliateRules: savedCategoryRules,
      partner: simPartner,
      settings: state.settings,
    });
    const payout = !resolved.enabled
      ? 0
      : resolved.type === 'fixed'
        ? Math.round(resolved.value * qty * 100) / 100
        : Math.round(((subtotal * resolved.value) / 100) * 100) / 100;
    const catName = simProduct?.categoryIds?.[0]
      ? categoryById.get(simProduct.categoryIds[0])?.name ?? 'Uncategorized'
      : 'Uncategorized';
    return { qty, unitPrice, subtotal, resolved, payout, catName };
  }, [simProduct, simQty, simPartner, state.categories, savedCategoryRules, state.settings, categoryById]);

  const isGlobalCat = selectedCatId === GLOBAL_SCOPE;
  const existingCatRule = !isGlobalCat ? ruleByCategoryId.get(selectedCatId) ?? null : null;

  return (
    <section
      aria-label="Category and Product Affiliate Commission Rules"
      className="grid grid-cols-1 xl:grid-cols-5 gap-6"
    >
      {/* Left 3 cols: Category & Specific Product Rules Editor */}
      <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Category &amp; Product Commission Rules
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Set custom percentage (%) or fixed MAD/unit rates per category or for any specific
              product. Priority: Product → Category → Partner → Global Default.
            </p>
          </div>

          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0 self-start">
            <button
              type="button"
              onClick={() => setMode('category')}
              data-testid="aff-rules-tab-category"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                mode === 'category'
                  ? 'bg-white dark:bg-slate-900 text-teal-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5" />
              By Category ({savedCategoryRules.length})
            </button>
            <button
              type="button"
              onClick={() => setMode('product')}
              data-testid="aff-rules-tab-product"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                mode === 'product'
                  ? 'bg-white dark:bg-slate-900 text-teal-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              By Product ({productsWithOverrides.length})
            </button>
          </div>
        </div>

        {/* MODE 1: BY CATEGORY */}
        {mode === 'category' && (
          <div className="space-y-5">
            <form onSubmit={handleSaveCategoryRule} className="space-y-4">
              <div>
                <label htmlFor="aff-cat-scope" className="block text-xs font-medium mb-1">
                  Select Category
                </label>
                <select
                  id="aff-cat-scope"
                  value={selectedCatId}
                  onChange={(e) => loadCategoryIntoEditor(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                >
                  <option value={GLOBAL_SCOPE}>
                    Global Default (Fallback for categories without custom rules)
                  </option>
                  {orderedCategories.map((c) => {
                    const hasCustom = ruleByCategoryId.has(c.id);
                    return (
                      <option key={c.id} value={c.id}>
                        {c.isChild ? `  ↳ ${c.label}` : c.label}
                        {hasCustom ? ' ★ [Custom Rule]' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="p-4 rounded-lg bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {isGlobalCat
                      ? 'Global Default'
                      : categoryById.get(selectedCatId)?.name ?? selectedCatId}
                  </p>
                  <p className="text-xs text-slate-500">
                    {isGlobalCat
                      ? 'Applies to any product without a product or category override.'
                      : existingCatRule
                        ? 'Custom affiliate rule active for this category (and its child subcategories).'
                        : 'Currently inheriting Global Default. Save below to create a custom rule.'}
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catEnabled}
                    onChange={(e) => setCatEnabled(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700"
                  />
                  Commissions Enabled
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="aff-cat-type" className="block text-xs font-medium mb-1">
                    Commission Type
                  </label>
                  <select
                    id="aff-cat-type"
                    value={catType}
                    onChange={(e) => setCatType(e.target.value as CommissionValueType)}
                    disabled={!catEnabled}
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 disabled:opacity-50"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (MAD / unit)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="aff-cat-value" className="block text-xs font-medium mb-1">
                    {catType === 'fixed' ? 'Fixed Amount (MAD / unit)' : 'Commission Rate (%)'}
                  </label>
                  <input
                    id="aff-cat-value"
                    type="number"
                    min="0"
                    max={catType === 'percentage' ? 100 : undefined}
                    step="0.5"
                    disabled={!catEnabled}
                    value={catValue}
                    onChange={(e) => setCatValue(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                {!isGlobalCat && existingCatRule ? (
                  <button
                    type="button"
                    onClick={() => handleRemoveCategoryRule(selectedCatId)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset to Global Default
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">
                    Subcategories inherit parent category rules unless overridden.
                  </span>
                )}

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isGlobalCat ? 'Save Global Default' : 'Save Category Rule'}
                </button>
              </div>
            </form>

            {/* Active Category Rules List */}
            {savedCategoryRules.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Active Custom Category Rules ({savedCategoryRules.length})
                </p>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  {savedCategoryRules.map((rule) => {
                    const catName = categoryById.get(rule.categoryId)?.name ?? rule.categoryId;
                    return (
                      <div
                        key={rule.categoryId}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs bg-white dark:bg-slate-900"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {catName}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500">
                            {rule.enabled
                              ? formatAffiliateCommissionLabel(rule.value, rule.type, currency)
                              : 'Disabled (0 MAD)'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => loadCategoryIntoEditor(rule.categoryId)}
                            className="px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveCategoryRule(rule.categoryId)}
                            aria-label={`Remove rule for ${catName}`}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* MODE 2: BY SPECIFIC PRODUCT */}
        {mode === 'product' && (
          <div className="space-y-5">
            <form onSubmit={handleSaveProductOverride} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="aff-prod-filter" className="block text-xs font-medium mb-1">
                    Filter Products
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="aff-prod-filter"
                      type="search"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search by title or SKU..."
                      className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="aff-prod-select" className="block text-xs font-medium mb-1">
                    Select Product ({filteredProducts.length})
                  </label>
                  <select
                    id="aff-prod-select"
                    value={selectedProduct?.id ?? ''}
                    onChange={(e) => loadProductIntoEditor(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  >
                    {filteredProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({formatMoney(getEffectiveProductPrice(p), currency)})
                        {p.affiliateCommissionOverride != null ? ' ★ [Custom]' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedProduct && (
                <>
                  <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {selectedProduct.title}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        SKU: {selectedProduct.sku} · Price:{' '}
                        {formatMoney(getEffectiveProductPrice(selectedProduct), currency)}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full font-mono text-[11px] ${
                        selectedProduct.affiliateCommissionOverride != null
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {selectedProduct.affiliateCommissionOverride != null
                        ? `Custom: ${formatAffiliateCommissionLabel(
                            selectedProduct.affiliateCommissionOverride,
                            selectedProduct.affiliateCommissionType ?? 'percentage',
                            currency
                          )}`
                        : 'Inheriting Category / Default'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="aff-prod-type" className="block text-xs font-medium mb-1">
                        Commission Type
                      </label>
                      <select
                        id="aff-prod-type"
                        value={prodType}
                        onChange={(e) => setProdType(e.target.value as CommissionValueType)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="fixed">Fixed Amount (MAD / unit)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="aff-prod-value" className="block text-xs font-medium mb-1">
                        {prodType === 'fixed'
                          ? 'Fixed Commission (MAD / unit)'
                          : 'Commission Rate (%)'}
                      </label>
                      <input
                        id="aff-prod-value"
                        type="number"
                        min="0"
                        max={prodType === 'percentage' ? 100 : undefined}
                        step="0.5"
                        value={prodValue}
                        onChange={(e) => setProdValue(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {selectedProduct.affiliateCommissionOverride != null ? (
                      <button
                        type="button"
                        disabled={savingProduct}
                        onClick={() =>
                          persistProductAffiliateOverride(
                            selectedProduct.id,
                            null,
                            selectedProduct.affiliateCommissionType ?? 'percentage'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40 rounded-lg cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Clear Product Override
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">
                        Overrides category, partner, and global rates for this product.
                      </span>
                    )}

                    <button
                      type="submit"
                      disabled={savingProduct}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingProduct ? 'Saving…' : 'Save Product Override'}
                    </button>
                  </div>
                </>
              )}
            </form>

            {/* Active Product Overrides List */}
            {productsWithOverrides.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Products with Custom Affiliate Rates ({productsWithOverrides.length})
                </p>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden max-h-64 overflow-y-auto">
                  {productsWithOverrides.map((p) => (
                    <div
                      key={p.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs bg-white dark:bg-slate-900"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {p.title}
                        </p>
                        <p className="text-[11px] font-mono text-teal-700 dark:text-teal-400">
                          {formatAffiliateCommissionLabel(
                            p.affiliateCommissionOverride!,
                            p.affiliateCommissionType ?? 'percentage',
                            currency
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => loadProductIntoEditor(p.id)}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            persistProductAffiliateOverride(
                              p.id,
                              null,
                              p.affiliateCommissionType ?? 'percentage'
                            )
                          }
                          aria-label={`Clear override for ${p.title}`}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right 2 cols: Live Affiliate Commission Simulator */}
      <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Affiliate Commission Simulator
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Automatically resolves Product → Category → Partner → Global Default and previews the
              exact payout.
            </p>
          </div>
          <Calculator className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-1" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="aff-sim-prod" className="block text-xs font-medium mb-1">
              Purchased Product
            </label>
            <select
              id="aff-sim-prod"
              value={simProduct?.id ?? ''}
              onChange={(e) => setSimProductId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({formatMoney(getEffectiveProductPrice(p), currency)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="aff-sim-qty" className="block text-xs font-medium mb-1">
              Qty
            </label>
            <input
              id="aff-sim-qty"
              type="number"
              min="1"
              value={simQty}
              onChange={(e) => setSimQty(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
            />
          </div>
        </div>

        <div>
          <label htmlFor="aff-sim-partner" className="block text-xs font-medium mb-1">
            Affiliate Partner (Optional)
          </label>
          <select
            id="aff-sim-partner"
            value={simPartnerId}
            onChange={(e) => setSimPartnerId(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
          >
            <option value="__none__">Any Standard Partner (No Partner Override)</option>
            {approvedPartners.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
                {u.affiliateCommissionOverride != null
                  ? ` (Partner Override: ${formatAffiliateCommissionLabel(
                      u.affiliateCommissionOverride,
                      u.affiliateCommissionType ?? 'percentage',
                      currency
                    )})`
                  : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Applied Commission Rule</span>
            <span className="font-semibold text-teal-800 dark:text-teal-400 text-right">
              {simResult.resolved.sourceLabel}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Product Category</span>
            <span className="text-slate-800 dark:text-slate-200">{simResult.catName}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">
              Qualifying Purchase ({simResult.qty} × {formatMoney(simResult.unitPrice, currency)})
            </span>
            <span className="font-mono font-medium text-slate-900 dark:text-white">
              {formatMoney(simResult.subtotal, currency)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Effective Rate</span>
            <span className="font-mono text-slate-900 dark:text-white">
              {simResult.resolved.enabled
                ? formatAffiliateCommissionLabel(
                    simResult.resolved.value,
                    simResult.resolved.type,
                    currency
                  )
                : 'Disabled (0)'}
            </span>
          </div>
          <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Affiliate Payout
            </span>
            <span className="text-base font-mono font-semibold text-teal-800 dark:text-teal-400">
              {formatMoney(simResult.payout, currency)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
