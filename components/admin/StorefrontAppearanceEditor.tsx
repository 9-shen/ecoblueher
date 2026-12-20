'use client';

import React, { useMemo, useState } from 'react';
import {
  GalleryHorizontalEnd,
  LayoutGrid,
  Palette,
  RotateCcw,
  Save,
} from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import {
  DASHBOARD_THEME_PRESETS,
  DEFAULT_STOREFRONT_THEME,
  mergeDashboardTheme,
  mergeStorefrontTheme,
  resolveSectionDesign,
  STOREFRONT_COLOR_PRESETS,
} from '@/lib/storefront-theme';
import type {
  DashboardThemeConfig,
  Product,
  StorefrontCardRadius,
  StorefrontCardStyle,
  StorefrontColumns,
  StorefrontDisplayMode,
  StorefrontImageAspect,
  StorefrontThemeConfig,
} from '@/lib/types';

interface StorefrontAppearanceEditorProps {
  initialTheme?: StorefrontThemeConfig;
  sampleProduct: Product | null;
  onSave: (theme: StorefrontThemeConfig) => void;
}

const SURFACE_PRESETS = [
  { label: 'Pure White', hex: '#ffffff' },
  { label: 'Warm Paper', hex: '#fcfcfa' },
  { label: 'Soft Mint', hex: '#f0fdf4' },
  { label: 'Light Slate', hex: '#f8fafc' },
];

export function StorefrontAppearanceEditor({
  initialTheme,
  sampleProduct,
  onSave,
}: StorefrontAppearanceEditorProps) {
  const [draft, setDraft] = useState<StorefrontThemeConfig>(() =>
    mergeStorefrontTheme(initialTheme)
  );
  const [hexInput, setHexInput] = useState<string>(() =>
    mergeStorefrontTheme(initialTheme).primaryColor
  );

  const previewDesign = useMemo(() => resolveSectionDesign(null, draft), [draft]);
  const dashDraft = useMemo(
    () => mergeDashboardTheme(draft.dashboardTheme),
    [draft.dashboardTheme]
  );

  const updateDraft = (patch: Partial<StorefrontThemeConfig>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const updateDashDraft = (patch: Partial<DashboardThemeConfig>) => {
    setDraft((prev) => ({
      ...prev,
      dashboardTheme: {
        ...mergeDashboardTheme(prev.dashboardTheme),
        ...patch,
      },
    }));
  };

  const handlePrimaryColorChange = (nextHex: string) => {
    setHexInput(nextHex);
    if (/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(nextHex.trim())) {
      updateDraft({ primaryColor: nextHex.trim() });
    }
  };

  const handleReset = () => {
    const fresh = { ...DEFAULT_STOREFRONT_THEME };
    setDraft(fresh);
    setHexInput(fresh.primaryColor);
  };

  return (
    <section
      data-testid="cms-appearance-editor"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Palette className="w-3.5 h-3.5" />
            <span>Storefront Theme &amp; Product Card Studio</span>
          </div>
          <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
            Product Card Design, Colors &amp; Default Layout
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Customize your storefront green brand palette, product card structure, stock bar,
            dual-action buttons, default grid/carousel layout, and column count.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:border-slate-400 rounded-md cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Green Default
          </button>

          <button
            type="button"
            data-testid="cms-save-appearance"
            onClick={() => onSave(mergeStorefrontTheme(draft))}
            style={{ backgroundColor: previewDesign.primaryColor, color: previewDesign.primaryTextColor }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md hover:brightness-95 transition-all cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Appearance
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <div className="xl:col-span-8 space-y-5">
          {/* Primary Brand Color & Card Surface */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Primary Accent &amp; CTA Color
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {STOREFRONT_COLOR_PRESETS.map((preset) => {
                  const active =
                    draft.primaryColor.toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={`${preset.label} (${preset.hex})`}
                      aria-label={`Select ${preset.label}`}
                      onClick={() => {
                        updateDraft({ primaryColor: preset.hex });
                        setHexInput(preset.hex);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: preset.hex }}
                      />
                      <span>{preset.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="color"
                  aria-label="Custom primary color picker"
                  value={previewDesign.primaryColor}
                  onChange={(e) => {
                    updateDraft({ primaryColor: e.target.value });
                    setHexInput(e.target.value);
                  }}
                  className="w-9 h-9 p-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white cursor-pointer"
                />
                <input
                  type="text"
                  aria-label="Primary hex color"
                  value={hexInput}
                  onChange={(e) => handlePrimaryColorChange(e.target.value)}
                  placeholder="#059669"
                  className="w-32 px-2.5 py-1.5 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <span className="text-[11px] text-slate-400">Any custom hex</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Card Surface Background
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {SURFACE_PRESETS.map((surf) => {
                  const active =
                    draft.cardSurfaceColor.toLowerCase() === surf.hex.toLowerCase();
                  return (
                    <button
                      key={surf.hex}
                      type="button"
                      onClick={() => updateDraft({ cardSurfaceColor: surf.hex })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer ${
                        active
                          ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0"
                        style={{ backgroundColor: surf.hex }}
                      />
                      <span>{surf.label}</span>
                    </button>
                  );
                })}
                <input
                  type="color"
                  aria-label="Custom card surface color"
                  value={previewDesign.cardSurfaceColor}
                  onChange={(e) => updateDraft({ cardSurfaceColor: e.target.value })}
                  className="w-8 h-8 p-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Card Style, Default Layout Mode & Columns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Card Style Preset
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'commerce_dual', label: 'Dual CTA' },
                    { id: 'classic_minimal', label: 'Minimal' },
                  ] as { id: StorefrontCardStyle; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateDraft({ cardStyle: opt.id })}
                    className={`px-2.5 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      draft.cardStyle === opt.id
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Default Section Layout
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'grid', label: 'Grid', icon: LayoutGrid },
                    { id: 'carousel', label: 'Carousel', icon: GalleryHorizontalEnd },
                  ] as {
                    id: StorefrontDisplayMode;
                    label: string;
                    icon: typeof LayoutGrid;
                  }[]
                ).map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateDraft({ defaultDisplayMode: opt.id })}
                      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        draft.defaultDisplayMode === opt.id
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Default Desktop Columns
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {([3, 4, 5, 6] as StorefrontColumns[]).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => updateDraft({ defaultColumns: col })}
                    className={`py-2 text-xs font-mono font-semibold rounded-md border transition-colors cursor-pointer ${
                      draft.defaultColumns === col
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Image Aspect, Corners & CTA Button Labels */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Product Image Ratio
              <select
                value={draft.imageAspect}
                onChange={(e) =>
                  updateDraft({ imageAspect: e.target.value as StorefrontImageAspect })
                }
                className="mt-1 w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="square">Square (1:1)</option>
                <option value="landscape">Landscape (4:3)</option>
                <option value="portrait">Portrait (4:5)</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Card Corner Style
              <select
                value={draft.cardRadius}
                onChange={(e) =>
                  updateDraft({ cardRadius: e.target.value as StorefrontCardRadius })
                }
                className="mt-1 w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="sharp">Sharp</option>
                <option value="rounded">Rounded (Default)</option>
                <option value="soft">Soft Pill-Card</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Buy Now Label
              <input
                type="text"
                value={draft.buyNowLabel}
                onChange={(e) => updateDraft({ buyNowLabel: e.target.value })}
                placeholder="Buy Now"
                className="mt-1 w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Add to Cart Label
              <input
                type="text"
                value={draft.addToCartLabel}
                onChange={(e) => updateDraft({ addToCartLabel: e.target.value })}
                placeholder="Add to Cart"
                className="mt-1 w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
          </div>

          {/* Element Visibility Toggles */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.showStockBar}
                onChange={(e) => updateDraft({ showStockBar: e.target.checked })}
              />
              Show Stock &amp; Demand Bar
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.showBuyNow}
                onChange={(e) => updateDraft({ showBuyNow: e.target.checked })}
              />
              Show Buy Now Primary Button
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.showCategoryBadge}
                onChange={(e) => updateDraft({ showCategoryBadge: e.target.checked })}
              />
              Show Category Name
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.showDescription}
                onChange={(e) => updateDraft({ showDescription: e.target.checked })}
              />
              Show Short Description
            </label>
          </div>
        </div>

        {/* Live Card Preview Column */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950 p-4 flex flex-col items-center">
          <div className="w-full flex items-center justify-between text-[11px] font-medium text-slate-500 mb-3">
            <span>Live Product Card Preview</span>
            <span className="font-mono">
              {draft.defaultDisplayMode === 'carousel' ? 'Carousel' : `${draft.defaultColumns}-Col Grid`}
            </span>
          </div>
          {sampleProduct ? (
            <div className="w-full max-w-[235px]" data-testid="cms-live-card-preview">
              <ProductCard
                product={sampleProduct}
                designOverride={previewDesign}
                previewMode
              />
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-8">Add a product to preview card design.</p>
          )}
        </div>
      </div>

      {/* Admin Dashboard Theme Studio (Sidebar, Active, Hover, Buttons & Links) */}
      <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Admin Dashboard Colors (Active, Hover, Buttons &amp; Links)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Customize sidebar active pills, hover highlights, primary dashboard buttons, and interactive links. Click Save Appearance above to persist to PostgreSQL.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {DASHBOARD_THEME_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => updateDraft({ dashboardTheme: { ...preset.theme } })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:border-slate-400 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <span
                  className="w-3 h-3 rounded-full border border-black/10"
                  style={{ backgroundColor: preset.theme.sidebarActiveBg }}
                />
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                { key: 'sidebarActiveBg', label: 'Active Nav Background' },
                { key: 'sidebarActiveText', label: 'Active Nav Text' },
                { key: 'sidebarHoverBg', label: 'Hover Nav Background' },
                { key: 'sidebarHoverText', label: 'Hover Nav Text' },
                { key: 'buttonBg', label: 'Primary Button' },
                { key: 'buttonHoverBg', label: 'Primary Button Hover' },
                { key: 'linkColor', label: 'Links & Accents' },
                { key: 'linkHoverColor', label: 'Link Hover Color' },
                { key: 'accentSoftBg', label: 'Soft Accent Pill Bg' },
                { key: 'sidebarBg', label: 'Sidebar Surface (Light)' },
              ] as Array<{ key: keyof DashboardThemeConfig; label: string }>
            ).map(({ key, label }) => (
              <label
                key={key}
                className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950"
              >
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {label}
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={dashDraft[key]}
                    onChange={(e) => updateDashDraft({ [key]: e.target.value })}
                    className="w-7 h-7 rounded border border-slate-300 cursor-pointer bg-transparent"
                  />
                  <span className="text-[11px] font-mono text-slate-500 w-14">
                    {dashDraft[key]}
                  </span>
                </div>
              </label>
            ))}
          </div>

          {/* Live Dashboard UI Preview */}
          <div
            className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
            style={{ backgroundColor: dashDraft.sidebarBg }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Live Dashboard Preview
              </span>
              <span
                className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                style={{
                  backgroundColor: dashDraft.accentSoftBg,
                  color: dashDraft.linkColor,
                }}
              >
                Admin Badge
              </span>
            </div>

            <div className="space-y-1.5">
              <div
                className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between"
                style={{
                  backgroundColor: dashDraft.sidebarActiveBg,
                  color: dashDraft.sidebarActiveText,
                }}
              >
                <span>Active Sidebar Item</span>
                <span className="text-[10px] opacity-80">Active</span>
              </div>
              <div
                className="px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between"
                style={{
                  backgroundColor: dashDraft.sidebarHoverBg,
                  color: dashDraft.sidebarHoverText,
                }}
              >
                <span>Hovered Sidebar Item</span>
                <span className="text-[10px] opacity-80">Hover</span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-200/70">
              <button
                type="button"
                style={{ backgroundColor: dashDraft.buttonBg, color: '#ffffff' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = dashDraft.buttonHoverBg;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = dashDraft.buttonBg;
                }}
                className="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer"
              >
                Primary Button
              </button>
              <span
                style={{ color: dashDraft.linkColor }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = dashDraft.linkHoverColor;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = dashDraft.linkColor;
                }}
                className="text-xs font-semibold underline cursor-pointer transition-colors"
              >
                Interactive Link →
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
