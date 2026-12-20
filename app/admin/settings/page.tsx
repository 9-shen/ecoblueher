'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Coins,
  Copy,
  Database,
  ExternalLink,
  Gift,
  Image as ImageIcon,
  Mail,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Store,
  Truck,
  Upload,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { calculateOrderCashback } from '@/lib/cashback';
import { formatMoney } from '@/lib/commission-engine';
import { CURRENCY_META, SUPPORTED_CURRENCIES } from '@/lib/exchange-rates';
import { mergeStorefrontTheme } from '@/lib/storefront-theme';
import { useApp } from '@/lib/store';
import type { CommissionValueType, CurrencyCode } from '@/lib/types';

export default function AdminSettingsPage() {
  const {
    state,
    currentUser,
    currency: activeCurrency,
    setCurrency: setActiveCurrency,
    exchangeRates,
    exchangeRatesLoading,
    refreshExchangeRates,
    updateSettings,
    resetPrototypeData,
    showToast,
  } = useApp();
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const [tab, setTab] = useState<'general' | 'currency' | 'shipping' | 'wholesale' | 'cashback' | 'smtp' | 'supabase'>('general');

  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
  const [supabaseServiceRoleKey, setSupabaseServiceRoleKey] = useState('');
  const [supabaseTesting, setSupabaseTesting] = useState(false);
  const [supabaseResult, setSupabaseResult] = useState<{
    ok: boolean;
    databaseConnected: boolean;
    dbLatencyMs: number | null;
    supabaseUrl: string;
    supabaseConfigured: boolean;
    supabaseReachable: boolean;
    supabaseHttpStatus: number | null;
    supabaseLatencyMs: number | null;
    serviceRoleVerified: boolean | null;
    envStatus: {
      hasSupabaseUrl: boolean;
      hasSupabaseAnonKey: boolean;
      hasSupabaseServiceRoleKey: boolean;
    };
    message: string;
  } | null>(null);

  useEffect(() => {
    if (tab !== 'supabase') return;
    let active = true;
    setSupabaseTesting(true);
    apiFetch<NonNullable<typeof supabaseResult>>('/api/v1/admin/settings/supabase-status')
      .then((res) => {
        if (!active) return;
        setSupabaseResult(res);
        if (res.supabaseUrl && !supabaseUrl) {
          setSupabaseUrl(res.supabaseUrl);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        showToast(
          err instanceof Error ? err.message : 'Unable to check Supabase status',
          'error'
        );
      })
      .finally(() => {
        if (active) setSupabaseTesting(false);
      });
    return () => {
      active = false;
    };
  }, [tab]);

  const handleTestSupabase = async () => {
    setSupabaseTesting(true);
    try {
      const res = await apiFetch<NonNullable<typeof supabaseResult>>(
        '/api/v1/admin/settings/test-supabase',
        {
          method: 'POST',
          body: JSON.stringify({
            supabaseUrl: supabaseUrl.trim() || undefined,
            supabaseAnonKey: supabaseAnonKey.trim() || undefined,
            supabaseServiceRoleKey: supabaseServiceRoleKey.trim() || undefined,
          }),
        }
      );
      setSupabaseResult(res);
      showToast(
        res.message,
        res.ok && (!supabaseUrl.trim() || res.supabaseReachable) ? 'success' : 'error'
      );
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'Supabase connection test failed',
        'error'
      );
    } finally {
      setSupabaseTesting(false);
    }
  };

  const coolifyEnvSnippet = [
    `# Backend (ecoblueher-api)`,
    `SUPABASE_URL=${supabaseUrl.trim() || 'https://supabase.yourdomain.com'}`,
    `SUPABASE_ANON_KEY=${supabaseAnonKey.trim() || '<SUPABASE_ANON_KEY>'}`,
    `SUPABASE_SERVICE_ROLE_KEY=${supabaseServiceRoleKey.trim() || '<SUPABASE_SERVICE_ROLE_KEY>'}`,
    ``,
    `# Frontend (ecoblueher-web) — public only, never put SERVICE_ROLE_KEY here`,
    `NEXT_PUBLIC_SUPABASE_URL=${supabaseUrl.trim() || 'https://supabase.yourdomain.com'}`,
    `NEXT_PUBLIC_SUPABASE_ANON_KEY=${supabaseAnonKey.trim() || '<SUPABASE_ANON_KEY>'}`,
  ].join('\n');

  const initialTheme = mergeStorefrontTheme(state.settings.storefrontTheme);
  const [logoUrl, setLogoUrl] = useState(initialTheme.logoUrl ?? '/logo.png');
  const [faviconUrl, setFaviconUrl] = useState(initialTheme.faviconUrl ?? '/favicon.png');
  const [logoHeight, setLogoHeight] = useState<number>(initialTheme.logoHeight ?? 38);
  const [showStoreNameWithLogo, setShowStoreNameWithLogo] = useState<boolean>(
    initialTheme.showStoreNameWithLogo ?? false
  );

  const handleBrandFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'logo' | 'favicon'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const limitMb = Math.max(0.1, Number(maxImageUploadSizeMb) || 1);
    if (file.size > limitMb * 1024 * 1024) {
      showToast(`File exceeds max upload limit of ${limitMb} MB`, 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      if (target === 'logo') {
        setLogoUrl(result);
        showToast('Logo loaded — click Save Settings to publish', 'success');
      } else {
        setFaviconUrl(result);
        showToast('Favicon loaded — click Save Settings to publish', 'success');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const [storeName, setStoreName] = useState(state.settings.storeName);
  const [supportEmail, setSupportEmail] = useState(state.settings.supportEmail);
  const [phone, setPhone] = useState(state.settings.phone);
  const [address, setAddress] = useState(state.settings.address);
  const [currency, setCurrency] = useState<CurrencyCode>(state.settings.currency || 'MAD');
  const [converterMad, setConverterMad] = useState('1000');
  const [flatShippingFee, setFlatShippingFee] = useState(String(state.settings.flatShippingFee));
  const [freeShippingByQtyEnabled, setFreeShippingByQtyEnabled] = useState(
    state.settings.freeShippingByQtyEnabled ?? true
  );
  const [freeShippingMinQty, setFreeShippingMinQty] = useState(
    String(state.settings.freeShippingMinQty ?? 5)
  );
  const [wholesaleMinOrderQty, setWholesaleMinOrderQty] = useState(
    String(state.settings.wholesaleMinOrderQty ?? 5)
  );
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(
    String(state.settings.freeShippingThreshold)
  );
  const [guestCheckout, setGuestCheckout] = useState(state.settings.guestCheckoutEnabled);
  const [maxImageUploadSizeMb, setMaxImageUploadSizeMb] = useState(
    String(state.settings.maxImageUploadSizeMb ?? 1)
  );
  const [cashbackEnabledDraft, setCashbackEnabledDraft] = useState<boolean | null>(null);
  const [cashbackTypeDraft, setCashbackTypeDraft] = useState<CommissionValueType | null>(null);
  const [cashbackValueDraft, setCashbackValueDraft] = useState<string | null>(null);
  const [cashbackPreviewMad, setCashbackPreviewMad] = useState('1000');
  const [cashbackPreviewItems, setCashbackPreviewItems] = useState('4');

  const cashbackEnabled = cashbackEnabledDraft ?? state.settings.cashbackEnabled ?? true;
  const cashbackType = cashbackTypeDraft ?? state.settings.cashbackType ?? 'percentage';
  const cashbackValue =
    cashbackValueDraft ?? String(state.settings.cashbackValue ?? 5);

  const [smtpHost, setSmtpHost] = useState(state.settings.smtpHost);
  const [smtpPort, setSmtpPort] = useState(String(state.settings.smtpPort));
  const [smtpFromEmail, setSmtpFromEmail] = useState(state.settings.smtpFromEmail);
  const [orderTemplate, setOrderTemplate] = useState(state.settings.emailOrderConfirmationTemplate);

  const parsedCashbackVal = Math.max(0, Number(cashbackValue) || 0);
  const clampedCashbackVal =
    cashbackType === 'percentage' ? Math.min(100, parsedCashbackVal) : parsedCashbackVal;

  const cashbackPreviewSample = Math.max(0, Number(cashbackPreviewMad) || 0);
  const cashbackPreviewItemCount = Math.max(1, Math.floor(Number(cashbackPreviewItems) || 1));
  const cashbackPreviewFirst = calculateOrderCashback({
    subtotal: cashbackPreviewSample,
    itemCount: cashbackPreviewItemCount,
    priorQualifyingOrderCount: 0,
    settings: {
      cashbackEnabled,
      cashbackType,
      cashbackValue: clampedCashbackVal,
    },
  });
  const cashbackPreviewRepeat = calculateOrderCashback({
    subtotal: cashbackPreviewSample,
    itemCount: cashbackPreviewItemCount,
    priorQualifyingOrderCount: 1,
    settings: {
      cashbackEnabled,
      cashbackType,
      cashbackValue: clampedCashbackVal,
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMaxMb = Number(maxImageUploadSizeMb);
    const parsedMinQty = Math.max(1, Math.floor(Number(freeShippingMinQty) || 5));
    const parsedWholesaleMinQty = Math.max(1, Math.floor(Number(wholesaleMinOrderQty) || 5));
    updateSettings({
      storeName: storeName.trim() || 'ecoblueher',
      supportEmail,
      phone,
      address,
      currency,
      vatRate: 0,
      flatShippingFee: Math.max(0, Number(flatShippingFee) || 0),
      freeShippingThreshold: Math.max(0, Number(freeShippingThreshold) || 0),
      freeShippingByQtyEnabled,
      freeShippingMinQty: parsedMinQty,
      wholesaleMinOrderQty: parsedWholesaleMinQty,
      guestCheckoutEnabled: guestCheckout,
      maxImageUploadSizeMb: Number.isFinite(parsedMaxMb) && parsedMaxMb > 0 ? parsedMaxMb : 1,
      cashbackEnabled,
      cashbackType,
      cashbackValue: clampedCashbackVal,
      smtpHost,
      smtpPort: Number(smtpPort) || 587,
      smtpFromEmail,
      emailOrderConfirmationTemplate: orderTemplate,
      storefrontTheme: {
        ...mergeStorefrontTheme(state.settings.storefrontTheme),
        logoUrl: logoUrl.trim(),
        faviconUrl: faviconUrl.trim() || '/favicon.png',
        logoHeight: Math.min(72, Math.max(20, Math.round(logoHeight))),
        showStoreNameWithLogo,
      },
    });
    setWholesaleMinOrderQty(String(parsedWholesaleMinQty));
    setCashbackEnabledDraft(null);
    setCashbackTypeDraft(null);
    setCashbackValueDraft(null);
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-slate-900 dark:text-slate-100">
            Store Settings
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Store identity, default currency, flexible shipping rules, wholesale, cashback, SMTP
            email configuration, and Self-Hosted Supabase diagnostics.
          </p>
        </div>

        <button
          type="button"
          onClick={resetPrototypeData}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-red-500 hover:text-red-700 rounded-lg cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Local Demo Data
        </button>
      </div>

      {/* Full-width Tabs Bar */}
      <div className="w-full flex flex-wrap items-center p-1.5 bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl gap-1">
        {(
          [
            { id: 'general', label: 'General & Media', icon: Store },
            { id: 'currency', label: 'Currency & Rates', icon: Coins },
            { id: 'shipping', label: 'Shipping & Checkout', icon: Truck },
            { id: 'wholesale', label: 'Wholesale', icon: Building2 },
            { id: 'cashback', label: 'Cashback', icon: Gift },
            { id: 'smtp', label: 'SMTP & Email Templates', icon: Mail },
            ...(isSuperAdmin
              ? ([{ id: 'supabase', label: 'Supabase & Database', icon: Database }] as const)
              : []),
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`settings-tab-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap transition-all ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-teal-900 dark:text-white shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSave}
        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6 shadow-xs"
      >
        {tab === 'general' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Store Identity &amp; Contact
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Displayed across the storefront header, checkout receipts, and customer emails.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="set-store-name" className="block text-xs font-medium mb-1">
                    Store Name
                  </label>
                  <input
                    id="set-store-name"
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label htmlFor="set-currency" className="block text-xs font-medium mb-1">
                    Default Currency
                  </label>
                  <select
                    id="set-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  >
                    <option value="MAD">MAD (Moroccan Dirham)</option>
                    <option value="EUR">EUR (Euro)</option>
                    <option value="USD">USD (US Dollar)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="set-email" className="block text-xs font-medium mb-1">
                    Support Email
                  </label>
                  <input
                    id="set-email"
                    type="email"
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label htmlFor="set-phone" className="block text-xs font-medium mb-1">
                    Studio Phone
                  </label>
                  <input
                    id="set-phone"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="set-address" className="block text-xs font-medium mb-1">
                  Physical Address
                </label>
                <input
                  id="set-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="lg:border-l lg:border-slate-100 lg:dark:border-slate-800 lg:pl-6 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Media &amp; Upload Policy
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Limits applied to product featured images and gallery uploads.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
                <label htmlFor="set-max-upload-mb" className="block text-xs font-medium">
                  Max Image Upload Size (MB)
                </label>
                <input
                  id="set-max-upload-mb"
                  type="number"
                  min="0.1"
                  max="10"
                  step="0.1"
                  value={maxImageUploadSizeMb}
                  onChange={(e) => setMaxImageUploadSizeMb(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Dynamically enforced on Featured Image and Product Gallery uploads (default: 1 MB).
                </p>
              </div>
            </div>

            {/* Brand Logo & Favicon Controls */}
            <div className="lg:col-span-3 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    Brand Logo &amp; Favicon
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Control the storefront header, footer, admin sidebar logo, and browser tab favicon.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl('/logo.png');
                    setFaviconUrl('/favicon.png');
                    setLogoHeight(38);
                    setShowStoreNameWithLogo(false);
                    showToast('Restored default EcoBlueHer logo & favicon — click Save Settings', 'info');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset to Default Logo
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Live Preview Card */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Live Header Preview
                  </p>
                  <div className="h-20 px-4 rounded-lg bg-white border border-slate-200 flex items-center justify-center gap-2.5 overflow-hidden">
                    {logoUrl.trim() ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logoUrl}
                        alt={storeName || 'Store logo'}
                        style={{ height: `${logoHeight}px` }}
                        className="w-auto max-w-[180px] object-contain"
                      />
                    ) : null}
                    {(showStoreNameWithLogo || !logoUrl.trim()) && (
                      <span className="font-display text-lg font-semibold text-slate-900">
                        {storeName || 'ecoblueher'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-slate-500">Browser Tab Favicon</span>
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={faviconUrl || '/favicon.png'}
                        alt="Favicon preview"
                        className="w-4 h-4 object-contain"
                      />
                      <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                        {storeName || 'ecoblueher'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Logo Controls */}
                <div className="space-y-3">
                  <div>
                    <label htmlFor="set-logo-url" className="block text-xs font-medium mb-1">
                      Logo Image URL or Upload
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="set-logo-url"
                        type="text"
                        placeholder="/logo.png or https://..."
                        value={logoUrl}
                        onChange={(e) => setLogoUrl(e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                      />
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-teal-800 hover:bg-teal-900 rounded-lg cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        Upload
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          className="hidden"
                          onChange={(e) => handleBrandFileUpload(e, 'logo')}
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="set-logo-height" className="text-xs font-medium">
                        Logo Height
                      </label>
                      <span className="text-xs font-mono text-slate-500">{logoHeight}px</span>
                    </div>
                    <input
                      id="set-logo-height"
                      type="range"
                      min={24}
                      max={64}
                      step={2}
                      value={logoHeight}
                      onChange={(e) => setLogoHeight(Number(e.target.value))}
                      className="w-full accent-teal-700 cursor-pointer"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={showStoreNameWithLogo}
                      onChange={(e) => setShowStoreNameWithLogo(e.target.checked)}
                      className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    Show Store Name text beside Logo
                  </label>
                </div>

                {/* Favicon Controls */}
                <div className="space-y-3">
                  <div>
                    <label htmlFor="set-favicon-url" className="block text-xs font-medium mb-1">
                      Favicon URL or Upload
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="set-favicon-url"
                        type="text"
                        placeholder="/favicon.png or https://..."
                        value={faviconUrl}
                        onChange={(e) => setFaviconUrl(e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                      />
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        Upload
                        <input
                          type="file"
                          accept="image/png,image/x-icon,image/svg+xml,image/webp"
                          className="hidden"
                          onChange={(e) => handleBrandFileUpload(e, 'favicon')}
                        />
                      </label>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
                      Square PNG/ICO/SVG recommended. Leave <code className="font-mono">/logo.png</code> empty to fall back to the text wordmark.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'currency' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-currency-tab" className="block text-xs font-medium mb-1">
                  Default Store Currency
                </label>
                <select
                  id="set-currency-tab"
                  data-testid="settings-default-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                >
                  <option value="MAD">MAD — Moroccan Dirham (Default)</option>
                  <option value="EUR">EUR — Euro (€)</option>
                  <option value="USD">USD — US Dollar ($)</option>
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  Base ledger currency is MAD. All prices convert automatically to EUR &amp; USD.
                </p>
              </div>

              <div>
                <p className="block text-xs font-medium mb-1">Active Admin Preview Currency</p>
                <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                  {SUPPORTED_CURRENCIES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setActiveCurrency(code)}
                      className={`px-3.5 py-1.5 text-xs font-mono rounded transition-colors cursor-pointer ${
                        activeCurrency === code
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Also available anytime in the Admin top bar.
                </p>
              </div>
            </div>

            {/* Live Exchange Rates Card */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-4 bg-slate-50/60 dark:bg-slate-950/40">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Live Exchange Rates (MAD Base)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Provider: {exchangeRates.provider} · Updated{' '}
                    <span className="font-mono">
                      {exchangeRates.fetchedAt.replace('T', ' ').slice(0, 16)} UTC
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  disabled={exchangeRatesLoading}
                  onClick={() => void refreshExchangeRates(true)}
                  data-testid="refresh-exchange-rates-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${exchangeRatesLoading ? 'animate-spin' : ''}`} />
                  {exchangeRatesLoading ? 'Syncing...' : 'Refresh Live Rates'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {SUPPORTED_CURRENCIES.map((code) => {
                  const rate = exchangeRates.rates[code];
                  const inverse = rate > 0 ? 1 / rate : 0;
                  const meta = CURRENCY_META[code];
                  return (
                    <div
                      key={code}
                      data-testid={`exchange-rate-card-${code}`}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {meta.code} · {meta.name}
                        </span>
                        {meta.isDefault && (
                          <span className="font-mono text-[10px] text-teal-800 dark:text-teal-400">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="mt-2 font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100">
                        {code === 'MAD'
                          ? '1.0000 MAD'
                          : `1 MAD = ${meta.symbol}${rate.toFixed(4)}`}
                      </p>
                      <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500">
                        {code === 'MAD'
                          ? 'Canonical store base'
                          : `1 ${code} ≈ ${inverse.toFixed(2)} MAD`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Conversion Preview */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Conversion Preview
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Test any MAD catalog or payout amount against the active live rates.
                  </p>
                </div>
                <div className="w-full sm:w-44">
                  <label htmlFor="converter-mad" className="block text-[11px] text-slate-500 mb-1">
                    Amount in MAD
                  </label>
                  <input
                    id="converter-mad"
                    data-testid="rate-converter-input"
                    type="number"
                    min="0"
                    step="10"
                    value={converterMad}
                    onChange={(e) => setConverterMad(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                {SUPPORTED_CURRENCIES.map((code) => (
                  <div
                    key={code}
                    className="flex items-center justify-between px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800/40 text-xs"
                  >
                    <span className="text-slate-500">{code}</span>
                    <span
                      data-testid={`converter-output-${code}`}
                      className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100"
                    >
                      {formatMoney(Math.max(0, Number(converterMad) || 0), code, exchangeRates.rates)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'shipping' && (
          <div className="space-y-6" data-testid="settings-shipping-panel">
            <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Flexible Shipping Pricing & Free Shipping Rules
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                VAT/TVA is disabled (0%). Set your flexible shipping price and control how many
                items qualify an order for free delivery.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-ship-fee" className="block text-xs font-medium mb-1">
                  Shipping Price (MAD)
                </label>
                <input
                  id="set-ship-fee"
                  data-testid="shipping-fee-input"
                  type="number"
                  min="0"
                  step="1"
                  value={flatShippingFee}
                  onChange={(e) => setFlatShippingFee(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Flexible delivery fee charged when free shipping conditions are not met. Set 0 for
                  always-free delivery.
                </p>
              </div>

              <div>
                <label htmlFor="set-free-ship" className="block text-xs font-medium mb-1">
                  Optional: Free Shipping Over Order Total (MAD)
                </label>
                <input
                  id="set-free-ship"
                  type="number"
                  min="0"
                  step="10"
                  value={freeShippingThreshold}
                  onChange={(e) => setFreeShippingThreshold(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Leave at 0 to disable order-amount free shipping and rely on item quantity only.
                </p>
              </div>
            </div>

            {/* Quantity-based Free Shipping */}
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Free Shipping by Item Quantity
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Automatically waive shipping when total cart quantity exceeds your threshold.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer shrink-0">
                  <input
                    id="set-free-ship-qty-enabled"
                    data-testid="free-ship-qty-toggle"
                    type="checkbox"
                    checked={freeShippingByQtyEnabled}
                    onChange={(e) => setFreeShippingByQtyEnabled(e.target.checked)}
                    className="w-4 h-4 accent-teal-800 cursor-pointer"
                  />
                  <span>{freeShippingByQtyEnabled ? 'Enabled' : 'Disabled'}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label htmlFor="set-free-ship-min-qty" className="block text-xs font-medium mb-1">
                    Free Shipping When Quantity Exceeds (Items)
                  </label>
                  <input
                    id="set-free-ship-min-qty"
                    data-testid="free-ship-min-qty-input"
                    type="number"
                    min="1"
                    step="1"
                    disabled={!freeShippingByQtyEnabled}
                    value={freeShippingMinQty}
                    onChange={(e) => setFreeShippingMinQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 disabled:opacity-50"
                  />
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3 text-xs space-y-1">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Live Shipping Rule Preview
                  </p>
                  {freeShippingByQtyEnabled ? (
                    <p className="text-slate-600 dark:text-slate-400">
                      Orders with{' '}
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        1–{Math.max(1, Math.floor(Number(freeShippingMinQty) || 5))} items
                      </span>{' '}
                      pay{' '}
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {formatMoney(Math.max(0, Number(flatShippingFee) || 0), activeCurrency, exchangeRates.rates)}
                      </span>
                      . Orders with{' '}
                      <span className="font-mono font-semibold text-teal-800 dark:text-teal-400">
                        more than {Math.max(1, Math.floor(Number(freeShippingMinQty) || 5))} items (
                        {Math.max(1, Math.floor(Number(freeShippingMinQty) || 5)) + 1}+)
                      </span>{' '}
                      ship <span className="font-semibold text-teal-800 dark:text-teal-400">FREE</span>.
                    </p>
                  ) : (
                    <p className="text-slate-600 dark:text-slate-400">
                      Quantity-based free shipping is disabled. Flat fee of{' '}
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {formatMoney(Math.max(0, Number(flatShippingFee) || 0), activeCurrency, exchangeRates.rates)}
                      </span>{' '}
                      applies.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={guestCheckout}
                onChange={(e) => setGuestCheckout(e.target.checked)}
              />
              Allow guest checkout without account registration
            </label>
          </div>
        )}

        {tab === 'wholesale' && (
          <div className="space-y-6" data-testid="settings-wholesale-panel">
            <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Wholesale Minimum Order Quantity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Choose the minimum total number of products a partner must add to their wholesale
                cart (e.g., 3, 4, 5, or any custom quantity) to unlock wholesale checkout.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <p className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Quick Quantity Presets
                </p>
                <div className="flex flex-wrap gap-2">
                  {[3, 4, 5, 6, 10].map((preset) => {
                    const isSelected = Math.max(1, Math.floor(Number(wholesaleMinOrderQty) || 0)) === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        data-testid={`wholesale-qty-preset-${preset}`}
                        onClick={() => setWholesaleMinOrderQty(String(preset))}
                        className={`px-3.5 py-2 text-xs font-mono font-semibold rounded-md border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-teal-800 text-white border-teal-800'
                            : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-teal-700'
                        }`}
                      >
                        {preset} items
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div>
                  <label htmlFor="set-wholesale-min-qty" className="block text-xs font-medium mb-1">
                    Custom Minimum Quantity (Total Units)
                  </label>
                  <input
                    id="set-wholesale-min-qty"
                    data-testid="wholesale-min-qty-input"
                    type="number"
                    min="1"
                    max="500"
                    step="1"
                    value={wholesaleMinOrderQty}
                    onChange={(e) => setWholesaleMinOrderQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Applied across the Wholesale Catalog, quick-add pack buttons, and Wholesale
                    Checkout validation.
                  </p>
                </div>

                <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-1.5 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Active Wholesale Rule Preview
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    Partners can mix any wholesale-eligible products across categories. Checkout
                    unlocks automatically once their cart reaches{' '}
                    <span
                      data-testid="wholesale-min-qty-preview"
                      className="font-mono font-semibold text-teal-800 dark:text-teal-400"
                    >
                      {Math.max(1, Math.floor(Number(wholesaleMinOrderQty) || 5))}{' '}
                      {Math.max(1, Math.floor(Number(wholesaleMinOrderQty) || 5)) === 1
                        ? 'item'
                        : 'items'}
                    </span>{' '}
                    or more.
                  </p>
                  <p className="text-[11px] text-slate-500 pt-1">
                    Quick-add button label on Wholesale Catalog:{' '}
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                      +{Math.max(1, Math.floor(Number(wholesaleMinOrderQty) || 5))} Pack
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'cashback' && (
          <div className="space-y-6" data-testid="settings-cashback-panel">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Per-Product Customer Loyalty Cashback
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Reward returning customers with wallet cashback calculated on each product item
                  starting from their 2nd order. First-time orders always earn 0.00 MAD.
                </p>
              </div>
              <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer shrink-0">
                <input
                  id="set-cashback-enabled"
                  data-testid="cashback-enabled-checkbox"
                  type="checkbox"
                  checked={cashbackEnabled}
                  onChange={(e) => setCashbackEnabledDraft(e.target.checked)}
                  className="w-4 h-4 accent-teal-800 cursor-pointer"
                />
                <span>{cashbackEnabled ? 'Cashback Enabled' : 'Cashback Disabled'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-cashback-type" className="block text-xs font-medium mb-1">
                  Cashback Reward Type
                </label>
                <select
                  id="set-cashback-type"
                  data-testid="cashback-type-select"
                  value={cashbackType}
                  disabled={!cashbackEnabled}
                  onChange={(e) => setCashbackTypeDraft(e.target.value as CommissionValueType)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 disabled:opacity-50"
                >
                  <option value="fixed">Fixed Amount (MAD) per Product Item</option>
                  <option value="percentage">Percentage (%) per Product Item</option>
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  {cashbackType === 'percentage'
                    ? 'Calculated per product line after discounts and summed for the order.'
                    : 'Multiplied by total product items (e.g. 5 MAD × 4 items = 20 MAD, capped at subtotal).'}
                </p>
              </div>

              <div>
                <label htmlFor="set-cashback-value" className="block text-xs font-medium mb-1">
                  {cashbackType === 'percentage'
                    ? 'Cashback Percentage per Product (%)'
                    : 'Fixed Cashback per Product Item (MAD)'}
                </label>
                <div className="relative">
                  <input
                    id="set-cashback-value"
                    data-testid="cashback-value-input"
                    type="number"
                    min="0"
                    max={cashbackType === 'percentage' ? '100' : undefined}
                    step={cashbackType === 'percentage' ? '0.5' : '1'}
                    disabled={!cashbackEnabled}
                    value={cashbackValue}
                    onChange={(e) => setCashbackValueDraft(e.target.value)}
                    className="w-full pl-3 pr-20 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 disabled:opacity-50"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400 pointer-events-none">
                    {cashbackType === 'percentage' ? '% / item' : 'MAD / item'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Applies automatically to Order #2, #3, and every subsequent qualifying order.
                </p>
              </div>
            </div>

            {/* Live Eligibility Preview */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-4 bg-slate-50/60 dark:bg-slate-950/40">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Per-Product Cashback Simulator
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Preview how orders with multiple items are rewarded before saving.
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-32">
                    <label htmlFor="cashback-sim-items" className="block text-[11px] text-slate-500 mb-1">
                      Items Quantity
                    </label>
                    <input
                      id="cashback-sim-items"
                      data-testid="cashback-sim-items-input"
                      type="number"
                      min="1"
                      step="1"
                      value={cashbackPreviewItems}
                      onChange={(e) => setCashbackPreviewItems(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div className="w-40">
                    <label htmlFor="cashback-sim-mad" className="block text-[11px] text-slate-500 mb-1">
                      Order Subtotal (MAD)
                    </label>
                    <input
                      id="cashback-sim-mad"
                      type="number"
                      min="0"
                      step="50"
                      value={cashbackPreviewMad}
                      onChange={(e) => setCashbackPreviewMad(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      1st Purchase (Order #1)
                    </span>
                    <span className="text-[11px] text-slate-500">Excluded</span>
                  </div>
                  <p
                    data-testid="cashback-preview-first"
                    className="mt-2 font-mono tabular-nums text-lg font-semibold text-slate-500"
                  >
                    {formatMoney(cashbackPreviewFirst.cashbackAmount, activeCurrency, exchangeRates.rates)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    First order earns no cashback; unlocks rewards for the next purchase.
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-900 rounded-lg p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      2nd+ Purchase ({cashbackPreviewItemCount} items)
                    </span>
                    <span className="text-[11px] font-medium text-teal-800 dark:text-teal-400">
                      {cashbackEnabled ? 'Wallet Credit' : 'Disabled'}
                    </span>
                  </div>
                  <p
                    data-testid="cashback-preview-repeat"
                    className="mt-2 font-mono tabular-nums text-lg font-semibold text-teal-800 dark:text-teal-400"
                  >
                    +{formatMoney(cashbackPreviewRepeat.cashbackAmount, activeCurrency, exchangeRates.rates)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {cashbackEnabled
                      ? cashbackType === 'percentage'
                        ? `${clampedCashbackVal}% per product across ${cashbackPreviewItemCount} items (${formatMoney(cashbackPreviewSample, activeCurrency, exchangeRates.rates)})`
                        : `${formatMoney(clampedCashbackVal, activeCurrency, exchangeRates.rates)} × ${cashbackPreviewItemCount} items`
                      : 'Enable cashback above to reward returning buyers.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'smtp' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="smtp-host" className="block text-xs font-medium mb-1">
                  SMTP Host
                </label>
                <input
                  id="smtp-host"
                  type="text"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label htmlFor="smtp-port" className="block text-xs font-medium mb-1">
                  Port (TLS/SSL)
                </label>
                <input
                  id="smtp-port"
                  type="number"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label htmlFor="smtp-from" className="block text-xs font-medium mb-1">
                  From Address
                </label>
                <input
                  id="smtp-from"
                  type="email"
                  value={smtpFromEmail}
                  onChange={(e) => setSmtpFromEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tpl-order" className="block text-xs font-medium mb-1">
                Order Confirmation Email Template
              </label>
              <textarea
                id="tpl-order"
                rows={4}
                value={orderTemplate}
                onChange={(e) => setOrderTemplate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Supported placeholders: {'{customer_name}'}, {'{order_number}'}, {'{order_total}'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => showToast(`Simulated test email dispatched to ${supportEmail}`, 'info')}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
            >
              Send Test Email
            </button>
          </div>
        )}

        {tab === 'supabase' && isSuperAdmin && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  Self-Hosted Supabase &amp; PostgreSQL Connection
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Verify your PostgreSQL Prisma connection and test your Self-Hosted Supabase URL,
                  Public / Anon Key, and Service Role Secret live. Secrets are never saved in
                  browser storage or returned by the API.
                </p>
              </div>
              <button
                type="button"
                onClick={handleTestSupabase}
                disabled={supabaseTesting}
                data-testid="test-supabase-btn"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-50 rounded-md cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${supabaseTesting ? 'animate-spin' : ''}`} />
                {supabaseTesting ? 'Testing…' : 'Test Connection'}
              </button>
            </div>

            {supabaseResult && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-500">PostgreSQL (Prisma)</span>
                    {supabaseResult.databaseConnected ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-600" />
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {supabaseResult.databaseConnected ? 'Connected' : 'Disconnected'}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                    {supabaseResult.dbLatencyMs !== null
                      ? `Latency: ${supabaseResult.dbLatencyMs} ms`
                      : 'No response'}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-500">Supabase REST (Anon)</span>
                    {supabaseResult.supabaseReachable ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-500" />
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {supabaseResult.supabaseReachable
                      ? 'Verified'
                      : supabaseResult.supabaseConfigured
                      ? `HTTP ${supabaseResult.supabaseHttpStatus ?? 'ERR'}`
                      : 'Not Configured'}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                    {supabaseResult.supabaseLatencyMs !== null
                      ? `Latency: ${supabaseResult.supabaseLatencyMs} ms`
                      : 'Enter URL + Anon Key'}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-500">Service Role Secret</span>
                    {supabaseResult.serviceRoleVerified === true ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {supabaseResult.serviceRoleVerified === true
                      ? 'Verified'
                      : supabaseResult.serviceRoleVerified === false
                      ? 'Rejected'
                      : 'Optional / Not Tested'}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                    Server-only secret
                  </p>
                </div>
              </div>
            )}

            {supabaseResult && (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-medium text-slate-500">Server .env detected:</span>
                <span
                  className={`px-2 py-0.5 rounded-full font-mono ${
                    supabaseResult.envStatus.hasSupabaseUrl
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  SUPABASE_URL: {supabaseResult.envStatus.hasSupabaseUrl ? 'set' : 'unset'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full font-mono ${
                    supabaseResult.envStatus.hasSupabaseAnonKey
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  SUPABASE_ANON_KEY: {supabaseResult.envStatus.hasSupabaseAnonKey ? 'set' : 'unset'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full font-mono ${
                    supabaseResult.envStatus.hasSupabaseServiceRoleKey
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  SUPABASE_SERVICE_ROLE_KEY:{' '}
                  {supabaseResult.envStatus.hasSupabaseServiceRoleKey ? 'set' : 'unset'}
                </span>
              </div>
            )}

            {supabaseResult?.message && (
              <p className="text-xs px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                {supabaseResult.message}
              </p>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-3">
                <div>
                  <label htmlFor="supabase-url" className="block text-xs font-medium mb-1">
                    Supabase URL (<code className="font-mono text-[11px]">SUPABASE_URL</code>)
                  </label>
                  <input
                    id="supabase-url"
                    type="url"
                    placeholder="https://supabase.yourdomain.com"
                    value={supabaseUrl}
                    onChange={(e) => setSupabaseUrl(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label htmlFor="supabase-anon-key" className="block text-xs font-medium mb-1">
                    Public / Anon Key (<code className="font-mono text-[11px]">SUPABASE_ANON_KEY</code>)
                  </label>
                  <input
                    id="supabase-anon-key"
                    type="text"
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    value={supabaseAnonKey}
                    onChange={(e) => setSupabaseAnonKey(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Leave blank to test the value already configured in the server environment.
                  </p>
                </div>

                <div>
                  <label htmlFor="supabase-service-key" className="block text-xs font-medium mb-1">
                    Service Role / Anon Secret (<code className="font-mono text-[11px]">SUPABASE_SERVICE_ROLE_KEY</code>)
                  </label>
                  <input
                    id="supabase-service-key"
                    type="password"
                    autoComplete="off"
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... (server-only, never stored in browser)"
                    value={supabaseServiceRoleKey}
                    onChange={(e) => setSupabaseServiceRoleKey(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Coolify Environment Variables Snippet
                  </p>
                  <div className="flex items-center gap-2">
                    <Link
                      href="/admin/dev-space"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-50 dark:hover:bg-teal-950/50"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Dev Space SQL
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(coolifyEnvSnippet);
                        showToast('Coolify .env snippet copied to clipboard', 'success');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      Copy .env
                    </button>
                  </div>
                </div>
                <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                  {coolifyEnvSnippet}
                </pre>
                <p className="text-[11px] text-slate-500">
                  Tip: Need to import the 24-table schema into Self-Hosted Supabase? Open{' '}
                  <Link href="/admin/dev-space" className="text-teal-700 dark:text-teal-400 underline">
                    Admin → Dev Space
                  </Link>{' '}
                  for 1-click <code className="font-mono">ecoblueher-supabase-schema.sql</code> download.
                </p>
              </div>
            </div>
          </div>
        )}

        {tab !== 'supabase' && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
