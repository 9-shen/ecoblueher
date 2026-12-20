'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Layers,
  Package,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { MlmTreeVisualizer } from '@/components/MlmTreeVisualizer';
import { SearchableCombobox } from '@/components/ui/SearchableCombobox';
import { TablePagination } from '@/components/ui/TablePagination';
import {
  buildMlmTree,
  DEFAULT_MLM_SCOPE_ID,
  formatMoney,
  getEffectiveProductPrice,
  getMaxConfiguredMlmDepth,
  normalizeMlmLevels,
  removeCategoryMlmRule,
  simulateProductDownlineCommissions,
  upsertCategoryMlmRule,
  WHOLESALE_MLM_SCOPE_ID,
} from '@/lib/commission-engine';
import { paginateSlice } from '@/lib/customer-table-query';
import type { ComboboxOption } from '@/lib/searchable-combobox';
import { useApp } from '@/lib/store';
import type {
  CategoryMlmRule,
  CommissionProgramPolicy,
  MlmLevel,
} from '@/lib/types';
import { getWholesaleUnitPrice } from '@/lib/wholesale-pricing';

function cloneLevelsForDraft(source: MlmLevel[], prefix: string): MlmLevel[] {
  return normalizeMlmLevels(
    source.map((lvl, idx) => ({
      ...lvl,
      id: `${prefix}-l${idx + 1}-${lvl.id}`,
    }))
  );
}

export default function AdminReferralNetworkPage() {
  const { state, currency, saveMlmLevels, updateSettings, showToast } = useApp();

  const savedCategoryRules = useMemo(
    () => state.settings.categoryMlmRules ?? [],
    [state.settings.categoryMlmRules]
  );

  // Selected category scope: 'default' | '__wholesale__' | Category.id
  const [selectedScopeId, setSelectedScopeId] = useState<string>(DEFAULT_MLM_SCOPE_ID);

  // Draft rule fields for whichever scope is currently selected
  const [scopeEnabled, setScopeEnabled] = useState<boolean>(state.settings.mlmEnabled);
  const [draftLevels, setDraftLevels] = useState<MlmLevel[]>(() =>
    normalizeMlmLevels(state.mlmLevels)
  );
  const [minOrder, setMinOrder] = useState<string>(String(state.settings.mlmMinOrderAmount));
  const [policy, setPolicy] = useState<CommissionProgramPolicy>(state.settings.programPolicy);
  const [selectedRootId, setSelectedRootId] = useState('u-admin');
  const [rulesPage, setRulesPage] = useState(1);
  const [rulesPageSize, setRulesPageSize] = useState(5);

  // Product Purchase Commission Simulator state
  const publishedProducts = useMemo(
    () => state.products.filter((p) => p.status === 'published'),
    [state.products]
  );
  const [simProductId, setSimProductId] = useState<string>(() => state.products[0]?.id ?? '');
  const [simOrderType, setSimOrderType] = useState<'retail' | 'wholesale'>('retail');
  const [simQty, setSimQty] = useState<string>('1');
  const [simBuyerId, setSimBuyerId] = useState<string>(() => {
    const deepBuyer =
      state.users.find((u) => u.id === 'u-driss') ?? state.users.find((u) => u.sponsorId);
    return deepBuyer?.id ?? 'generic';
  });

  const ruleByScopeId = useMemo(
    () => new Map(savedCategoryRules.map((r) => [r.categoryId, r])),
    [savedCategoryRules]
  );

  const paginatedCategoryRules = useMemo(
    () => paginateSlice(savedCategoryRules, rulesPage, rulesPageSize),
    [savedCategoryRules, rulesPage, rulesPageSize]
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

  const getScopeDisplayName = (scopeId: string): string => {
    if (scopeId === DEFAULT_MLM_SCOPE_ID) return 'Global Default';
    if (scopeId === WHOLESALE_MLM_SCOPE_ID) return 'Wholesale Products';
    return categoryById.get(scopeId)?.name ?? scopeId;
  };

  const isDefaultScope = selectedScopeId === DEFAULT_MLM_SCOPE_ID;
  const existingCustomRule = !isDefaultScope ? ruleByScopeId.get(selectedScopeId) ?? null : null;

  const loadScopeIntoEditor = (nextScopeId: string) => {
    setSelectedScopeId(nextScopeId);
    if (nextScopeId === DEFAULT_MLM_SCOPE_ID) {
      setScopeEnabled(state.settings.mlmEnabled);
      setDraftLevels(normalizeMlmLevels(state.mlmLevels));
      setMinOrder(String(state.settings.mlmMinOrderAmount));
      return;
    }

    const saved = ruleByScopeId.get(nextScopeId);
    if (saved) {
      setScopeEnabled(saved.enabled);
      setDraftLevels(normalizeMlmLevels(saved.levels));
      setMinOrder(String(saved.minOrderAmount));
    } else {
      // Pre-fill from Global Default so admin can customize effortlessly
      setScopeEnabled(true);
      setDraftLevels(cloneLevelsForDraft(state.mlmLevels, nextScopeId));
      setMinOrder(String(state.settings.mlmMinOrderAmount));
    }
  };

  const handleAddLevel = () => {
    const nextNum = draftLevels.length + 1;
    setDraftLevels([
      ...draftLevels,
      {
        id: `mlm-${selectedScopeId}-l${Date.now()}`,
        level: nextNum,
        type: 'percentage',
        value: 1,
        active: true,
      },
    ]);
  };

  const handleUpdateLevel = (idx: number, patch: Partial<MlmLevel>) => {
    setDraftLevels((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const handleRemoveLevel = (idx: number) => {
    setDraftLevels((prev) =>
      normalizeMlmLevels(prev.filter((_, i) => i !== idx))
    );
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMinOrder = Math.max(0, Number(minOrder) || 0);
    const normalizedLevels = normalizeMlmLevels(draftLevels);

    if (isDefaultScope) {
      saveMlmLevels(normalizedLevels);
      updateSettings({
        mlmEnabled: scopeEnabled,
        programPolicy: policy,
        mlmMinOrderAmount: parsedMinOrder,
      });
    } else {
      const nextRule: CategoryMlmRule = {
        categoryId: selectedScopeId,
        enabled: scopeEnabled,
        minOrderAmount: parsedMinOrder,
        levels: normalizedLevels,
      };
      const nextRules = upsertCategoryMlmRule(savedCategoryRules, nextRule);
      updateSettings({
        programPolicy: policy,
        categoryMlmRules: nextRules,
      });
      setDraftLevels(normalizedLevels);
      showToast(
        `${getScopeDisplayName(selectedScopeId)} commission rules saved`
      );
    }
  };

  const handleResetCategoryRule = (scopeId: string) => {
    const nextRules = removeCategoryMlmRule(savedCategoryRules, scopeId);
    updateSettings({ categoryMlmRules: nextRules });
    if (selectedScopeId === scopeId) {
      setScopeEnabled(true);
      setDraftLevels(cloneLevelsForDraft(state.mlmLevels, scopeId));
      setMinOrder(String(state.settings.mlmMinOrderAmount));
    }
    showToast(`${getScopeDisplayName(scopeId)} reset to Global Default`);
  };

  // Merge live draft into preview rules so the Simulator reflects unsaved changes in real time
  const previewDefaultLevels = isDefaultScope ? draftLevels : state.mlmLevels;
  const previewDefaultMinOrder = isDefaultScope
    ? Math.max(0, Number(minOrder) || 0)
    : state.settings.mlmMinOrderAmount;
  const previewDefaultEnabled = isDefaultScope ? scopeEnabled : state.settings.mlmEnabled;

  const previewCategoryRules = useMemo(() => {
    if (isDefaultScope) return savedCategoryRules;
    return upsertCategoryMlmRule(savedCategoryRules, {
      categoryId: selectedScopeId,
      enabled: scopeEnabled,
      minOrderAmount: Math.max(0, Number(minOrder) || 0),
      levels: draftLevels,
    });
  }, [isDefaultScope, savedCategoryRules, selectedScopeId, scopeEnabled, minOrder, draftLevels]);

  const maxDepth = useMemo(
    () =>
      Math.max(
        5,
        getMaxConfiguredMlmDepth(previewDefaultLevels, previewCategoryRules)
      ),
    [previewDefaultLevels, previewCategoryRules]
  );

  const fullTree = useMemo(
    () =>
      buildMlmTree({
        rootUserId: selectedRootId,
        users: state.users,
        orders: state.orders,
        commissions: state.commissions,
        maxDepth,
      }),
    [selectedRootId, state.users, state.orders, state.commissions, maxDepth]
  );

  const selectedProduct = useMemo(
    () =>
      state.products.find((p) => p.id === simProductId) ??
      publishedProducts[0] ??
      state.products[0] ??
      null,
    [state.products, publishedProducts, simProductId]
  );

  const selectedProductCategoryNames = useMemo(() => {
    if (!selectedProduct) return [];
    return selectedProduct.categoryIds
      .map((cid) => categoryById.get(cid)?.name)
      .filter((name): name is string => Boolean(name));
  }, [selectedProduct, categoryById]);

  const simUnitPriceOverride = useMemo(() => {
    if (!selectedProduct || simOrderType !== 'wholesale') return undefined;
    const wsPrice = getWholesaleUnitPrice(selectedProduct);
    return wsPrice ?? getEffectiveProductPrice(selectedProduct);
  }, [selectedProduct, simOrderType]);

  const simulation = useMemo(
    () =>
      simulateProductDownlineCommissions({
        product: selectedProduct,
        quantity: Math.max(1, Number(simQty) || 1),
        buyerId: simBuyerId === 'generic' ? null : simBuyerId,
        users: state.users,
        levels: previewDefaultLevels,
        minOrderAmount: previewDefaultMinOrder,
        orderType: simOrderType,
        categories: state.categories,
        categoryMlmRules: previewCategoryRules,
        defaultEnabled: previewDefaultEnabled,
        overrideUnitPrice: simUnitPriceOverride,
      }),
    [
      selectedProduct,
      simQty,
      simBuyerId,
      state.users,
      previewDefaultLevels,
      previewDefaultMinOrder,
      simOrderType,
      state.categories,
      previewCategoryRules,
      previewDefaultEnabled,
      simUnitPriceOverride,
    ]
  );

  const downlineBuyers = useMemo(
    () => state.users.filter((u) => Boolean(u.sponsorId)),
    [state.users]
  );

  const productOptions = useMemo<ComboboxOption[]>(
    () =>
      state.products.map((prod) => {
        const primaryCat = prod.categoryIds
          .map((cid) => categoryById.get(cid)?.name)
          .find(Boolean);
        return {
          value: prod.id,
          label: prod.title,
          subtitle: primaryCat ? `${primaryCat} · SKU ${prod.sku}` : `SKU ${prod.sku}`,
          meta: formatMoney(getEffectiveProductPrice(prod), currency),
          badge: prod.mlmExcluded ? 'Excluded' : undefined,
          keywords: [prod.slug, prod.sku, primaryCat ?? ''],
        };
      }),
    [state.products, categoryById, currency]
  );

  const downlineBuyerOptions = useMemo<ComboboxOption[]>(
    () => [
      ...downlineBuyers.map((u) => ({
        value: u.id,
        label: u.name,
        subtitle: u.email,
        meta: u.referralCode,
        keywords: [u.phone],
      })),
      {
        value: 'generic',
        label: 'Any Downline Member',
        subtitle: 'Preview all active tiers without a specific buyer',
        meta: 'All Tiers',
        keywords: ['generic', 'all', 'preview'],
      },
    ],
    [downlineBuyers]
  );

  const rootMemberOptions = useMemo<ComboboxOption[]>(
    () =>
      state.users.map((u) => ({
        value: u.id,
        label: u.name,
        subtitle: u.email,
        meta: u.referralCode,
        keywords: [u.role, u.phone],
      })),
    [state.users]
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Referral Program
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Configure independent multi-tier commission rules per product category and wholesale
            orders. Mixed-category orders calculate each product using its own category system.
          </p>
        </div>

        <Link
          href="/admin/mlm-payouts"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Manage Referral Payouts
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Category-Based Commission Rules Editor */}
        <form
          onSubmit={handleSaveConfig}
          className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5"
        >
          {/* Select Category Header */}
          <div className="space-y-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Category Commission Rules
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a category (or Wholesale Products) to configure its own tiers, rates,
                  minimum purchase, and active status independently.
                </p>
              </div>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {savedCategoryRules.length} custom{' '}
                {savedCategoryRules.length === 1 ? 'category' : 'categories'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-8">
                <label
                  htmlFor="mlm-category-select"
                  className="block text-xs font-medium text-slate-800 dark:text-slate-200 mb-1"
                >
                  Select Category
                </label>
                <select
                  id="mlm-category-select"
                  data-testid="mlm-category-select"
                  value={selectedScopeId}
                  onChange={(e) => loadScopeIntoEditor(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value={DEFAULT_MLM_SCOPE_ID}>
                    Global Default (Fallback for categories without custom rules)
                  </option>
                  <option value={WHOLESALE_MLM_SCOPE_ID}>
                    Wholesale Products (Wholesale Orders)
                    {ruleByScopeId.has(WHOLESALE_MLM_SCOPE_ID)
                      ? ruleByScopeId.get(WHOLESALE_MLM_SCOPE_ID)?.enabled
                        ? ' — Custom'
                        : ' — Disabled'
                      : ''}
                  </option>
                  <optgroup label="Store Categories">
                    {orderedCategories.map((cat) => {
                      const existing = ruleByScopeId.get(cat.id);
                      const suffix = existing
                        ? existing.enabled
                          ? ' — Custom'
                          : ' — Disabled'
                        : '';
                      return (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                          {suffix}
                        </option>
                      );
                    })}
                  </optgroup>
                </select>
              </div>

              <div className="sm:col-span-4 flex items-center justify-end gap-2">
                {!isDefaultScope && existingCustomRule && (
                  <button
                    type="button"
                    data-testid="mlm-reset-category-btn"
                    onClick={() => handleResetCategoryRule(selectedScopeId)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-red-400 hover:text-red-700 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset to Default
                  </button>
                )}
              </div>
            </div>

            {/* Category Active / Disabled Master Switch */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-md bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {getScopeDisplayName(selectedScopeId)}
                  {!isDefaultScope && (
                    <span className="ml-2 text-[11px] font-normal text-slate-500">
                      {existingCustomRule
                        ? '(Independent custom rule saved)'
                        : '(Currently inheriting Global Default — save to customize)'}
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {scopeEnabled
                    ? `Referral commissions are active for ${getScopeDisplayName(selectedScopeId)}.`
                    : `Commissions are completely disabled for ${getScopeDisplayName(selectedScopeId)} (0.00 MAD payout).`}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer shrink-0">
                <input
                  id="mlm-scope-enabled"
                  data-testid="mlm-scope-enabled"
                  type="checkbox"
                  checked={scopeEnabled}
                  onChange={(e) => setScopeEnabled(e.target.checked)}
                  className="w-4 h-4 accent-teal-800 cursor-pointer"
                />
                <span>{scopeEnabled ? 'Commissions Enabled' : 'Commissions Disabled'}</span>
              </label>
            </div>
          </div>

          {/* Tiers Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Commission Tiers ({draftLevels.length})
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Set number of tiers, commission value, fixed/unit vs percentage type, and toggle
                  each tier individually.
                </p>
              </div>
              <button
                type="button"
                data-testid="mlm-add-tier-btn"
                onClick={handleAddLevel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Tier
              </button>
            </div>

            <div className={`space-y-2.5 ${!scopeEnabled ? 'opacity-60' : ''}`}>
              {draftLevels.map((lvl, idx) => (
                <div
                  key={lvl.id}
                  data-testid={`mlm-tier-editor-${idx + 1}`}
                  className="grid grid-cols-12 gap-2.5 items-center p-3 rounded-md border border-slate-200 dark:border-slate-800"
                >
                  <div className="col-span-3 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200">
                    Tier {idx + 1}
                    {idx === 0 && (
                      <span className="block font-sans font-normal text-[11px] text-slate-500">
                        Direct sponsor
                      </span>
                    )}
                  </div>

                  <div className="col-span-3">
                    <select
                      value={lvl.type}
                      onChange={(e) =>
                        handleUpdateLevel(idx, {
                          type: e.target.value as 'percentage' | 'fixed',
                        })
                      }
                      aria-label={`Tier ${idx + 1} commission type`}
                      className="w-full px-2 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed / Unit (MAD)</option>
                    </select>
                  </div>

                  <div className="col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={lvl.value}
                      onChange={(e) => handleUpdateLevel(idx, { value: Number(e.target.value) })}
                      aria-label={`Tier ${idx + 1} commission value`}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={lvl.active}
                        aria-label={`Tier ${idx + 1} active`}
                        onChange={(e) => handleUpdateLevel(idx, { active: e.target.checked })}
                      />
                      Active
                    </label>
                  </div>

                  <div className="col-span-1 text-right">
                    <button
                      type="button"
                      disabled={draftLevels.length <= 1}
                      onClick={() => handleRemoveLevel(idx)}
                      aria-label={`Remove Tier ${idx + 1}`}
                      className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Minimum Purchase & Program Policy */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label htmlFor="referral-min-order" className="block text-xs font-medium mb-1">
                Minimum Qualifying Purchase for {getScopeDisplayName(selectedScopeId)} (MAD)
              </label>
              <input
                id="referral-min-order"
                data-testid="mlm-scope-min-order"
                type="number"
                min="0"
                step="10"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Checked against the net subtotal of products from this category in the order.
              </p>
            </div>

            <div>
              <label htmlFor="referral-policy" className="block text-xs font-medium mb-1">
                Store-Wide Affiliate & Referral Policy
              </label>
              <select
                id="referral-policy"
                value={policy}
                onChange={(e) => setPolicy(e.target.value as CommissionProgramPolicy)}
                className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              >
                <option value="stack">Stack (Pay Both Affiliate & Referral)</option>
                <option value="affiliate_priority">
                  Affiliate Priority (Referral only if no Affiliate)
                </option>
                <option value="mlm_only">Referral Program Only</option>
                <option value="affiliate_only">Affiliate Only</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-500">
              {isDefaultScope
                ? 'Applies to any product whose category has no custom rule.'
                : `Applies automatically whenever a customer buys products from ${getScopeDisplayName(selectedScopeId)}.`}
            </p>
            <button
              type="submit"
              data-testid="mlm-save-rule-btn"
              className="px-5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              {isDefaultScope ? 'Save Global Default' : `Save ${getScopeDisplayName(selectedScopeId)} Rule`}
            </button>
          </div>
        </form>

        {/* Product Purchase Commission Simulator */}
        <section
          data-testid="product-commission-simulator"
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Product Purchase Commission Simulator
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Automatically detects the product&apos;s category (or wholesale mode) and previews
                the exact upline payouts.
              </p>
            </div>
            <Package className="w-4 h-4 text-teal-800 dark:text-teal-400 shrink-0 mt-1" />
          </div>

          {/* Retail / Wholesale Order Type Switch */}
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-md gap-0.5">
            {(
              [
                { id: 'retail', label: 'Retail Order' },
                { id: 'wholesale', label: 'Wholesale Order' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`sim-order-type-${opt.id}`}
                onClick={() => setSimOrderType(opt.id)}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${
                  simOrderType === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-12 gap-2.5">
              <div className="col-span-9">
                <label htmlFor="sim-product" className="block text-xs font-medium mb-1">
                  Purchased Product
                </label>
                <SearchableCombobox
                  id="sim-product"
                  testId="sim-product-combobox"
                  value={selectedProduct?.id ?? ''}
                  options={productOptions}
                  onChange={setSimProductId}
                  placeholder="Select a product..."
                  searchPlaceholder="Search product by name, category, or SKU..."
                  emptyMessage="No matching products found."
                  pageSize={6}
                />
              </div>

              <div className="col-span-3">
                <label htmlFor="sim-qty" className="block text-xs font-medium mb-1">
                  Qty
                </label>
                <input
                  id="sim-qty"
                  type="number"
                  min="1"
                  max="99"
                  value={simQty}
                  onChange={(e) => setSimQty(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sim-buyer" className="block text-xs font-medium mb-1">
                Downline Buyer
              </label>
              <SearchableCombobox
                id="sim-buyer"
                testId="sim-buyer-combobox"
                value={simBuyerId}
                options={downlineBuyerOptions}
                onChange={setSimBuyerId}
                placeholder="Select downline buyer..."
                searchPlaceholder="Search member by name, email, or code..."
                emptyMessage="No matching downline members found."
                pageSize={6}
              />
            </div>
          </div>

          {/* Detected Category & Applied Rule Summary */}
          <div
            data-testid="sim-applied-rule"
            className="px-3.5 py-2.5 rounded-md bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Applied Commission Rule</span>
              <span className="font-semibold text-teal-800 dark:text-teal-400">
                {simulation.scopeLabel}
                {simulation.isCustomRule ? ' (Custom)' : ' (Default)'}
              </span>
            </div>
            {selectedProductCategoryNames.length > 0 && (
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>Product Category</span>
                <span className="text-slate-700 dark:text-slate-300">
                  {selectedProductCategoryNames.join(', ')}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
              <span className="text-slate-600 dark:text-slate-300">
                Qualifying Purchase ({simulation.quantity} ×{' '}
                {formatMoney(simulation.unitPrice, currency)})
              </span>
              <span
                data-testid="sim-purchase-subtotal"
                className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100"
              >
                {formatMoney(simulation.purchaseSubtotal, currency)}
              </span>
            </div>
          </div>

          {simulation.excluded && (
            <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2">
              This product is currently excluded from Referral Program commissions in its product
              settings.
            </p>
          )}

          {!simulation.excluded && simulation.categoryDisabled && (
            <p
              data-testid="sim-category-disabled-notice"
              className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2"
            >
              Referral commissions are disabled for <strong>{simulation.scopeLabel}</strong>.
              Purchases in this category earn 0.00 MAD.
            </p>
          )}

          {!simulation.excluded && !simulation.categoryDisabled && simulation.belowMinOrder && (
            <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2">
              Purchase subtotal is below the minimum qualifying threshold for{' '}
              <strong>{simulation.scopeLabel}</strong> (
              {formatMoney(simulation.appliedMinOrderAmount, currency)}).
            </p>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {simulation.tiers.length === 0 ? (
              <p className="py-3 text-slate-500">
                No active tiers configured for {simulation.scopeLabel}.
              </p>
            ) : (
              simulation.tiers.map((row) => (
                <div
                  key={row.level}
                  data-testid={`sim-tier-row-${row.level}`}
                  className="py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-slate-700 dark:text-slate-200 font-medium">
                      Tier {row.level} (
                      {row.type === 'percentage' ? `${row.value}%` : `${row.value} MAD/unit`})
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {simBuyerId === 'generic'
                        ? `Upline Sponsor Tier ${row.level}`
                        : row.beneficiaryName
                          ? `${row.beneficiaryName} · ${row.beneficiaryCode}`
                          : 'No upline sponsor at this tier'}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-400 whitespace-nowrap">
                    {formatMoney(row.payout, currency)}
                  </span>
                </div>
              ))
            )}
            <div className="pt-3 flex items-center justify-between font-semibold text-sm">
              <span>Total Referral Commission Pool</span>
              <span
                data-testid="sim-total-pool"
                className="font-mono tabular-nums text-slate-900 dark:text-white"
              >
                {formatMoney(simulation.totalPool, currency)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Configured Custom Category Rules Overview */}
      <section
        data-testid="configured-category-rules"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-teal-800 dark:text-teal-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Configured Category Commission Rules ({savedCategoryRules.length})
              </h2>
              <p className="text-xs text-slate-500">
                Categories listed below override the Global Default system independently.
              </p>
            </div>
          </div>
        </div>

        {savedCategoryRules.length === 0 ? (
          <div className="px-6 py-6 text-xs text-slate-500">
            All categories currently inherit the Global Default referral rule. Choose any category
            or Wholesale Products in <strong>Select Category</strong> above to create an independent
            commission structure.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-6 font-medium">Category / Scope</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium">Active Tiers</th>
                    <th className="py-2.5 px-4 font-medium text-right">Min Purchase</th>
                    <th className="py-2.5 px-6 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedCategoryRules.items.map((rule) => {
                    const activeTiers = rule.levels.filter((l) => l.active);
                    const isEditing = selectedScopeId === rule.categoryId;
                    return (
                      <tr
                        key={rule.categoryId}
                        data-testid={`category-rule-row-${rule.categoryId}`}
                        className={isEditing ? 'bg-teal-50/40 dark:bg-teal-950/20' : ''}
                      >
                        <td className="py-3 px-6 font-semibold text-slate-900 dark:text-slate-100">
                          {getScopeDisplayName(rule.categoryId)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                              rule.enabled
                                ? 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800'
                                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                            }`}
                          >
                            {rule.enabled ? 'Enabled' : 'Disabled'}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                          {activeTiers.length > 0
                            ? activeTiers
                                .map((l) =>
                                  l.type === 'percentage'
                                    ? `T${l.level}: ${l.value}%`
                                    : `T${l.level}: ${l.value} MAD/u`
                                )
                                .join(' · ')
                            : 'No active tiers'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatMoney(rule.minOrderAmount, currency)}
                        </td>
                        <td className="py-3 px-6 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => loadScopeIntoEditor(rule.categoryId)}
                              className="px-2.5 py-1 text-xs font-medium text-teal-800 dark:text-teal-400 border border-teal-200 dark:border-teal-800 hover:bg-teal-50 dark:hover:bg-teal-950/40 rounded cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResetCategoryRule(rule.categoryId)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-red-400 hover:text-red-700 rounded cursor-pointer"
                            >
                              Reset
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <TablePagination
              meta={paginatedCategoryRules}
              onPageChange={setRulesPage}
              onPageSizeChange={(size) => {
                setRulesPageSize(size);
                setRulesPage(1);
              }}
              pageSizeOptions={[5, 10, 20, 50]}
              testId="category-rules-pagination"
            />
          </>
        )}
      </section>

      {/* Full Network Members Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Referral Program Directory
          </h2>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="tree-root-select" className="text-slate-500 whitespace-nowrap">
              Inspect Root Member:
            </label>
            <div className="w-60">
              <SearchableCombobox
                id="tree-root-select"
                testId="tree-root-combobox"
                value={selectedRootId}
                options={rootMemberOptions}
                onChange={setSelectedRootId}
                placeholder="Select root member..."
                searchPlaceholder="Search member by name, email, or code..."
                emptyMessage="No matching members found."
                align="right"
                popoverWidthClass="w-72"
                pageSize={6}
              />
            </div>
          </div>
        </div>

        <MlmTreeVisualizer
          tree={fullTree}
          currency={currency}
          allUsers={state.users}
        />
      </div>
    </div>
  );
}
