'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Award,
  ChevronLeft,
  ChevronRight,
  Coins,
  Link2,
  MousePointerClick,
  RotateCcw,
  Search,
  TrendingUp,
  Users,
} from 'lucide-react';
import type {
  AffiliateLinkRow,
  AffiliateLinksQueryParams,
  AffiliatePartnerRow,
  AffiliatePartnersQueryParams,
  AffiliateProgramStats,
} from '@/lib/affiliate-stats';
import { AffiliateCommissionRulesPanel } from './AffiliateCommissionRulesPanel';
import {
  formatAffiliateCommissionLabel,
  formatMoney,
  getAffiliateDefaultCommissionType,
} from '@/lib/commission-engine';
import type { PaginatedResult } from '@/lib/customer-table-query';
import { useApp } from '@/lib/store';
import type { AffiliateStatus, CommissionValueType } from '@/lib/types';

interface AdminAffiliateDashboardProps {
  initialPartnersParams: AffiliatePartnersQueryParams;
  initialLinksParams: AffiliateLinksQueryParams;
  initialSsrStats: AffiliateProgramStats;
  initialSsrPartners: PaginatedResult<AffiliatePartnerRow>;
  initialSsrLinks: PaginatedResult<AffiliateLinkRow>;
}

function PaginationFooter({
  testId,
  itemLabel,
  meta,
  loading,
  onPageChange,
  onPageSizeChange,
}: {
  testId: string;
  itemLabel: string;
  meta: PaginatedResult<unknown>;
  loading: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}) {
  const pageNumbers: number[] = [];
  for (let p = 1; p <= meta.totalPages; p += 1) {
    pageNumbers.push(p);
  }

  return (
    <div
      data-testid={testId}
      className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
        <span data-testid={`${testId}-summary`} className="font-mono tabular-nums">
          {meta.totalItems === 0
            ? `Showing 0 ${itemLabel}`
            : `Showing ${meta.startIndex}–${meta.endIndex} of ${meta.totalItems} ${itemLabel}`}
        </span>
        {loading && <span className="text-teal-800 dark:text-teal-400">Updating...</span>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-1.5 text-slate-500">
          <span>Rows</span>
          <select
            aria-label={`Rows per page for ${itemLabel}`}
            value={meta.pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="px-2 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={25}>25</option>
          </select>
        </label>

        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            disabled={meta.page <= 1 || loading}
            onClick={() => onPageChange(meta.page - 1)}
            aria-label={`Previous ${itemLabel} page`}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Prev
          </button>

          {meta.totalPages <= 5 ? (
            <div className="inline-flex items-center gap-1 px-1">
              {pageNumbers.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onPageChange(p)}
                  disabled={loading}
                  aria-label={`${itemLabel} page ${p}`}
                  aria-current={p === meta.page ? 'page' : undefined}
                  className={`min-w-[28px] px-2 py-1 text-xs font-mono tabular-nums rounded border cursor-pointer transition-colors ${
                    p === meta.page
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-teal-700 dark:border-teal-700'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          ) : (
            <span className="px-2 font-mono tabular-nums text-slate-700 dark:text-slate-300">
              Page {meta.page} / {meta.totalPages}
            </span>
          )}

          <button
            type="button"
            disabled={meta.page >= meta.totalPages || loading}
            onClick={() => onPageChange(meta.page + 1)}
            aria-label={`Next ${itemLabel} page`}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminAffiliateDashboard({
  initialPartnersParams,
  initialLinksParams,
  initialSsrStats,
  initialSsrPartners,
  initialSsrLinks,
}: AdminAffiliateDashboardProps) {
  const { state, hydrated, currency, updateSettings, updateAffiliateStatus } = useApp();

  // Rules form state
  const [cookieDays, setCookieDays] = useState(String(state.settings.affiliateCookieDays));
  const [defaultCommissionType, setDefaultCommissionType] = useState<CommissionValueType>(() =>
    getAffiliateDefaultCommissionType(state.settings)
  );
  const [defaultRate, setDefaultRate] = useState(String(state.settings.affiliateDefaultRate));
  const [holdDays, setHoldDays] = useState(String(state.settings.affiliateHoldDays));
  const [minPayout, setMinPayout] = useState(String(state.settings.affiliateMinPayout));
  const [model, setModel] = useState(state.settings.affiliateAttributionModel);
  const [blockSelf, setBlockSelf] = useState(state.settings.affiliateBlockSelfReferral);

  // Sync form inputs once hydrated from localStorage
  const rulesSyncedRef = useRef(false);
  useEffect(() => {
    if (!hydrated || rulesSyncedRef.current) return;
    rulesSyncedRef.current = true;
    setCookieDays(String(state.settings.affiliateCookieDays));
    setDefaultCommissionType(getAffiliateDefaultCommissionType(state.settings));
    setDefaultRate(String(state.settings.affiliateDefaultRate));
    setHoldDays(String(state.settings.affiliateHoldDays));
    setMinPayout(String(state.settings.affiliateMinPayout));
    setModel(state.settings.affiliateAttributionModel);
    setBlockSelf(state.settings.affiliateBlockSelfReferral);
  }, [
    hydrated,
    state.settings,
  ]);

  // Partners table state
  const [partnersPage, setPartnersPage] = useState(initialPartnersParams.page ?? 1);
  const [partnersPageSize, setPartnersPageSize] = useState(initialPartnersParams.pageSize ?? 5);
  const [partnersSearch, setPartnersSearch] = useState(initialPartnersParams.search ?? '');
  const [partnersStatus, setPartnersStatus] = useState<string>(initialPartnersParams.status ?? 'all');

  // Tracking links table state
  const [linksPage, setLinksPage] = useState(initialLinksParams.page ?? 1);
  const [linksPageSize, setLinksPageSize] = useState(initialLinksParams.pageSize ?? 5);
  const [linksSearch, setLinksSearch] = useState(initialLinksParams.search ?? '');
  const [linksType, setLinksType] = useState<string>(initialLinksParams.targetType ?? 'all');

  // Server query results
  const [stats, setStats] = useState<AffiliateProgramStats>(initialSsrStats);
  const [partnersResult, setPartnersResult] =
    useState<PaginatedResult<AffiliatePartnerRow>>(initialSsrPartners);
  const [linksResult, setLinksResult] =
    useState<PaginatedResult<AffiliateLinkRow>>(initialSsrLinks);
  const [loading, setLoading] = useState(false);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const affiliateDigest = state.users
    .map(
      (u) =>
        `${u.id}:${u.affiliateStatus}:${u.affiliateCommissionOverride ?? ''}:${u.affiliateCommissionType ?? ''}`
    )
    .join('|');
  const linksDigest = state.affiliateLinks
    .map((l) => `${l.id}:${l.clicks}:${l.conversions}:${l.commissionEarned}`)
    .join('|');
  const payoutsDigest = state.payoutRequests
    .filter((p) => (p.source ?? 'affiliate') === 'affiliate')
    .map((p) => `${p.id}:${p.status}:${p.amount}`)
    .join('|');
  const stateFingerprint = `${hydrated ? 1 : 0}:${getAffiliateDefaultCommissionType(state.settings)}:${state.settings.affiliateDefaultRate}:${affiliateDigest}:${linksDigest}:${payoutsDigest}`;

  // Keep URL search params synced cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams();
    if (partnersPage > 1) sp.set('partnersPage', String(partnersPage));
    if (partnersPageSize !== 5) sp.set('partnersPageSize', String(partnersPageSize));
    if (partnersSearch.trim()) sp.set('partnersSearch', partnersSearch.trim());
    if (partnersStatus !== 'all') sp.set('partnersStatus', partnersStatus);
    if (linksPage > 1) sp.set('linksPage', String(linksPage));
    if (linksPageSize !== 5) sp.set('linksPageSize', String(linksPageSize));
    if (linksSearch.trim()) sp.set('linksSearch', linksSearch.trim());
    if (linksType !== 'all') sp.set('linksType', linksType);

    const qs = sp.toString();
    const nextUrl = qs ? `/admin/affiliate?${qs}` : '/admin/affiliate';
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [
    partnersPage,
    partnersPageSize,
    partnersSearch,
    partnersStatus,
    linksPage,
    linksPageSize,
    linksSearch,
    linksType,
  ]);

  // Execute server query whenever filters, pagination, or live store state changes
  useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();
    let active = true;

    async function fetchAffiliateData() {
      setLoading(true);
      try {
        const res = await fetch('/api/admin/affiliate/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            partnersQuery: {
              page: partnersPage,
              pageSize: partnersPageSize,
              search: partnersSearch,
              status: partnersStatus,
            },
            linksQuery: {
              page: linksPage,
              pageSize: linksPageSize,
              search: linksSearch,
              targetType: linksType,
            },
            dataset: {
              users: stateRef.current.users,
              affiliateLinks: stateRef.current.affiliateLinks,
              commissions: stateRef.current.commissions,
              payoutRequests: stateRef.current.payoutRequests,
              orders: stateRef.current.orders,
              settings: stateRef.current.settings,
            },
          }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          stats: AffiliateProgramStats;
          partners: PaginatedResult<AffiliatePartnerRow>;
          links: PaginatedResult<AffiliateLinkRow>;
        };
        if (!active) return;
        setStats(json.stats);
        setPartnersResult(json.partners);
        setLinksResult(json.links);
        if (json.partners.page !== partnersPage) setPartnersPage(json.partners.page);
        if (json.links.page !== linksPage) setLinksPage(json.links.page);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchAffiliateData();
    return () => {
      active = false;
      controller.abort();
    };
  }, [
    hydrated,
    partnersPage,
    partnersPageSize,
    partnersSearch,
    partnersStatus,
    linksPage,
    linksPageSize,
    linksSearch,
    linksType,
    stateFingerprint,
  ]);

  const handleSaveRules = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedRate = Number(defaultRate);
    const sanitizedRate = Number.isFinite(parsedRate)
      ? Math.max(0, defaultCommissionType === 'percentage' ? Math.min(100, parsedRate) : parsedRate)
      : 8;
    const parsedHold = Number(holdDays);
    const parsedMinPayout = Number(minPayout);
    updateSettings({
      affiliateCookieDays: Math.min(365, Math.max(1, Number(cookieDays) || 30)),
      affiliateDefaultCommissionType: defaultCommissionType,
      affiliateDefaultRate: sanitizedRate,
      affiliateHoldDays: Number.isFinite(parsedHold) ? Math.max(0, parsedHold) : 14,
      affiliateMinPayout: Number.isFinite(parsedMinPayout) ? Math.max(0, parsedMinPayout) : 200,
      affiliateAttributionModel: model,
      affiliateBlockSelfReferral: blockSelf,
    });
  };

  const hasPartnerFilters = partnersSearch.trim().length > 0 || partnersStatus !== 'all';
  const hasLinkFilters = linksSearch.trim().length > 0 || linksType !== 'all';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Affiliate Program
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Track referral performance, configure attribution rules, manage partner approvals, and
            audit tracking links.
          </p>
        </div>

        <Link
          href="/admin/affiliate-payouts"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Manage Affiliate Payouts
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Affiliate KPI Stats */}
      <section aria-label="Affiliate performance statistics" className="space-y-4">
        <div
          data-testid="affiliate-kpi-grid"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Active Partners</span>
              <Users className="w-4 h-4 text-slate-400" />
            </div>
            <p
              data-testid="stat-active-partners"
              className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100"
            >
              {stats.approvedPartners}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.totalPartners} total · {stats.pendingPartners} pending ·{' '}
              {stats.suspendedPartners} suspended
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Total Clicks & CVR</span>
              <MousePointerClick className="w-4 h-4 text-slate-400" />
            </div>
            <p
              data-testid="stat-total-clicks"
              className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100"
            >
              {stats.totalClicks.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.totalConversions} conversions ·{' '}
              <span className="font-mono text-teal-800 dark:text-teal-400 font-medium">
                {stats.conversionRate.toFixed(1)}% CVR
              </span>
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Tracked Revenue</span>
              <TrendingUp className="w-4 h-4 text-slate-400" />
            </div>
            <p
              data-testid="stat-tracked-revenue"
              className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100"
            >
              {formatMoney(stats.trackedRevenue, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.totalLinks} active links · {stats.totalUniqueVisitors.toLocaleString()} unique
              visitors
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Affiliate Commissions</span>
              <Coins className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            </div>
            <p
              data-testid="stat-total-commissions"
              className="mt-2 font-mono tabular-nums text-2xl font-semibold text-teal-800 dark:text-teal-400"
            >
              {formatMoney(stats.totalLinkCommission, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Paid {formatMoney(stats.affiliatePayoutsPaid, currency)} · Pending{' '}
              {formatMoney(stats.affiliatePayoutsPending, currency)}
            </p>
          </div>
        </div>

        {/* Highlights Strip: Top Partner + Order Ledger Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                <Award className="w-4 h-4 text-teal-800 dark:text-teal-400" />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-500">
                  Top Performing Partner
                </p>
                {stats.topPartner ? (
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                    <Link
                      href={`/admin/customers/${stats.topPartner.userId}`}
                      className="hover:text-teal-800 dark:hover:text-teal-400 hover:underline"
                    >
                      {stats.topPartner.name}
                    </Link>{' '}
                    <span className="font-mono text-xs text-slate-500">
                      · {stats.topPartner.referralCode}
                    </span>
                  </p>
                ) : (
                  <p className="text-sm text-slate-500 mt-0.5">No tracked partner activity yet</p>
                )}
              </div>
            </div>
            {stats.topPartner && (
              <div className="text-right">
                <p className="font-mono tabular-nums text-sm font-semibold text-teal-800 dark:text-teal-400">
                  {formatMoney(stats.topPartner.commissionEarned, currency)}
                </p>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {stats.topPartner.clicks} clicks · {stats.topPartner.conversions} conv.
                </p>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                <Link2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-500">
                  Order Attribution & Payout Queue
                </p>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {stats.affiliateOrdersCount} attributed orders ·{' '}
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                    {formatMoney(stats.approvedOrderCommissions, currency)} approved
                  </span>
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                {formatMoney(stats.affiliatePayoutsPending, currency)}
              </p>
              <p className="text-xs text-slate-500">Queued in Affiliate Payouts</p>
            </div>
          </div>
        </div>
      </section>

      {/* Attribution & Commission Rules */}
      <form
        onSubmit={handleSaveRules}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5"
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Cookie Tracking & Commission Rules
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label htmlFor="aff-cookie-days" className="block text-xs font-medium mb-1">
              Cookie Duration (1–365 days)
            </label>
            <input
              id="aff-cookie-days"
              type="number"
              min="1"
              max="365"
              value={cookieDays}
              onChange={(e) => setCookieDays(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
            />
          </div>

          <div>
            <label htmlFor="aff-commission-type" className="block text-xs font-medium mb-1">
              Commission Type
            </label>
            <select
              id="aff-commission-type"
              data-testid="aff-commission-type"
              value={defaultCommissionType}
              onChange={(e) => setDefaultCommissionType(e.target.value as CommissionValueType)}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (MAD)</option>
            </select>
          </div>

          <div>
            <label htmlFor="aff-default-rate" className="block text-xs font-medium mb-1">
              {defaultCommissionType === 'fixed'
                ? 'Default Commission (MAD / unit)'
                : 'Default Commission (%)'}
            </label>
            <input
              id="aff-default-rate"
              data-testid="aff-default-rate"
              type="number"
              min="0"
              max={defaultCommissionType === 'percentage' ? 100 : undefined}
              step="0.5"
              value={defaultRate}
              onChange={(e) => setDefaultRate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
            />
          </div>

          <div>
            <label htmlFor="aff-hold-days" className="block text-xs font-medium mb-1">
              Hold Period (Days)
            </label>
            <input
              id="aff-hold-days"
              type="number"
              min="0"
              value={holdDays}
              onChange={(e) => setHoldDays(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
            />
          </div>

          <div>
            <label htmlFor="aff-min-payout" className="block text-xs font-medium mb-1">
              Minimum Payout (MAD)
            </label>
            <input
              id="aff-min-payout"
              type="number"
              min="0"
              value={minPayout}
              onChange={(e) => setMinPayout(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">Attribution Model:</span>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value as 'last_click' | 'first_click')}
                aria-label="Attribution model"
                className="px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
              >
                <option value="last_click">Last Click Wins</option>
                <option value="first_click">First Click Wins</option>
              </select>
            </div>

            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={blockSelf}
                onChange={(e) => setBlockSelf(e.target.checked)}
              />
              Block self-referrals (recommended)
            </label>
          </div>

          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
          >
            Save Affiliate Settings
          </button>
        </div>
      </form>

      {/* Category & Specific Product Commission Rules + Live Simulator */}
      <AffiliateCommissionRulesPanel />

      {/* Affiliate Partners Table */}
      <section
        data-testid="affiliate-partners-section"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Affiliate Partners ({partnersResult.totalItems})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Approve, suspend, and review performance metrics for affiliate partners.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={partnersSearch}
                onChange={(e) => {
                  setPartnersSearch(e.target.value);
                  setPartnersPage(1);
                }}
                placeholder="Search partner or code..."
                aria-label="Search affiliate partners"
                className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md w-52"
              />
            </div>

            <select
              value={partnersStatus}
              onChange={(e) => {
                setPartnersStatus(e.target.value);
                setPartnersPage(1);
              }}
              aria-label="Filter partners by status"
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
            >
              <option value="all">All Statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="suspended">Suspended</option>
            </select>

            {hasPartnerFilters && (
              <button
                type="button"
                onClick={() => {
                  setPartnersSearch('');
                  setPartnersStatus('all');
                  setPartnersPage(1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-5 font-medium">Partner</th>
                <th className="py-3 px-4 font-medium">Code</th>
                <th className="py-3 px-4 font-medium">Rate</th>
                <th className="py-3 px-4 font-medium text-right">Clicks / Conv.</th>
                <th className="py-3 px-4 font-medium text-right">Earned</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {partnersResult.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-5 text-center text-sm text-slate-500">
                    No affiliate partners match your current filters.
                  </td>
                </tr>
              ) : (
                partnersResult.items.map(
                  ({
                    user: partner,
                    effectiveRate,
                    effectiveCommissionType,
                    clicks,
                    conversions,
                    commissionEarned,
                  }) => (
                    <tr
                      key={partner.id}
                      data-testid={`partner-row-${partner.id}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3 px-5">
                        <Link
                          href={`/admin/customers/${partner.id}`}
                          className="font-medium text-slate-900 dark:text-slate-100 hover:text-teal-800 dark:hover:text-teal-400 hover:underline"
                        >
                          {partner.name}
                        </Link>
                        <p className="text-xs text-slate-500">{partner.email}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {partner.referralCode}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatAffiliateCommissionLabel(
                          effectiveRate,
                          effectiveCommissionType,
                          currency
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {clicks.toLocaleString()} / {conversions}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-right font-semibold text-teal-800 dark:text-teal-400 whitespace-nowrap">
                        {formatMoney(commissionEarned, currency)}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 capitalize">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              partner.affiliateStatus === 'approved'
                                ? 'bg-teal-600'
                                : partner.affiliateStatus === 'pending'
                                  ? 'bg-amber-500'
                                  : 'bg-red-500'
                            }`}
                          />
                          <span
                            className={
                              partner.affiliateStatus === 'approved'
                                ? 'text-slate-700 dark:text-slate-200 font-medium'
                                : partner.affiliateStatus === 'pending'
                                  ? 'text-amber-700 dark:text-amber-400 font-medium'
                                  : 'text-red-700 dark:text-red-400 font-medium'
                            }
                          >
                            {partner.affiliateStatus}
                          </span>
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap space-x-1.5">
                        {(['approved', 'suspended'] as AffiliateStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={partner.affiliateStatus === st}
                            onClick={() => updateAffiliateStatus(partner.id, st)}
                            aria-label={`${st === 'approved' ? 'Approve' : 'Suspend'} partner ${partner.name}`}
                            className="px-2.5 py-1 text-xs border border-slate-200 dark:border-slate-700 hover:border-teal-700 disabled:opacity-35 rounded capitalize cursor-pointer disabled:cursor-not-allowed"
                          >
                            {st === 'approved' ? 'Approve' : 'Suspend'}
                          </button>
                        ))}
                      </td>
                    </tr>
                  )
                )
              )}
            </tbody>
          </table>
        </div>

        <PaginationFooter
          testId="partners-pagination-bar"
          itemLabel="partners"
          meta={partnersResult}
          loading={loading}
          onPageChange={setPartnersPage}
          onPageSizeChange={(nextSize) => {
            setPartnersPageSize(nextSize);
            setPartnersPage(1);
          }}
        />
      </section>

      {/* Active Tracking Links Table */}
      <section
        data-testid="affiliate-links-section"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Active Tracking Links ({linksResult.totalItems})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Monitor click-through volume, conversion efficiency, and earned commissions per link.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={linksSearch}
                onChange={(e) => {
                  setLinksSearch(e.target.value);
                  setLinksPage(1);
                }}
                placeholder="Search destination, URL, partner..."
                aria-label="Search tracking links"
                className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md w-56"
              />
            </div>

            <select
              value={linksType}
              onChange={(e) => {
                setLinksType(e.target.value);
                setLinksPage(1);
              }}
              aria-label="Filter tracking links by target type"
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
            >
              <option value="all">All Types</option>
              <option value="product">Product</option>
              <option value="category">Category</option>
              <option value="home">Homepage</option>
            </select>

            {hasLinkFilters && (
              <button
                type="button"
                onClick={() => {
                  setLinksSearch('');
                  setLinksType('all');
                  setLinksPage(1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-5 font-medium">Destination & Partner</th>
                <th className="py-3 px-4 font-medium">Tracking URL</th>
                <th className="py-3 px-4 font-medium text-right">Clicks</th>
                <th className="py-3 px-4 font-medium text-right">Conv. (CVR)</th>
                <th className="py-3 px-4 font-medium text-right">Revenue</th>
                <th className="py-3 px-5 font-medium text-right">Commission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {linksResult.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-5 text-center text-sm text-slate-500">
                    No tracking links match your current filters.
                  </td>
                </tr>
              ) : (
                linksResult.items.map(({ link, partnerName, partnerCode, conversionRate }) => (
                  <tr
                    key={link.id}
                    data-testid={`link-row-${link.id}`}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <td className="py-3 px-5">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {link.targetLabel}
                      </p>
                      <p className="text-xs text-slate-500">
                        {partnerName} · <span className="font-mono">{partnerCode}</span> ·{' '}
                        <span className="capitalize">{link.targetType}</span>
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p
                        title={link.url}
                        className="font-mono text-xs text-slate-500 max-w-[230px] truncate"
                      >
                        {link.url}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">{link.shortCode}</p>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {link.clicks.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right whitespace-nowrap">
                      <span className="text-slate-900 dark:text-slate-100">{link.conversions}</span>{' '}
                      <span className="text-xs text-slate-500">({conversionRate.toFixed(1)}%)</span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatMoney(link.revenue, currency)}
                    </td>
                    <td className="py-3 px-5 font-mono tabular-nums text-right font-semibold text-teal-800 dark:text-teal-400 whitespace-nowrap">
                      {formatMoney(link.commissionEarned, currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationFooter
          testId="links-pagination-bar"
          itemLabel="links"
          meta={linksResult}
          loading={loading}
          onPageChange={setLinksPage}
          onPageSizeChange={(nextSize) => {
            setLinksPageSize(nextSize);
            setLinksPage(1);
          }}
        />
      </section>
    </div>
  );
}
