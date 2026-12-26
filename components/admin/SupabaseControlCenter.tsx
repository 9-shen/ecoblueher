'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Copy,
  Database,
  Download,
  ExternalLink,
  HardDrive,
  Play,
  RefreshCw,
  Rocket,
  Server,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { useApp } from '@/lib/store';

interface SupabaseDiagnosticResult {
  ok: boolean;
  runtimeMode?: 'production' | 'development';
  dbSummary?: string;
  tableCounts?: {
    users: number;
    categories: number;
    products: number;
    orders: number;
    commissions: number;
    homepageBlocks: number;
    heroSlides: number;
    coupons: number;
  } | null;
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
}

interface SyncTableResult {
  table: string;
  rows: number;
  ok: boolean;
  status: number | null;
  error?: string;
}

export function SupabaseControlCenter() {
  const { showToast } = useApp();

  const [deployMode, setDeployMode] = useState<'local_dev' | 'production_vps'>('production_vps');
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
  const [supabaseServiceRoleKey, setSupabaseServiceRoleKey] = useState('');
  const [coolifyWebhookUrl, setCoolifyWebhookUrl] = useState('');
  const [coolifyApiToken, setCoolifyApiToken] = useState('');

  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<SupabaseDiagnosticResult | null>(null);

  const [dbActionBusy, setDbActionBusy] = useState<string | null>(null);
  const [dbActionLog, setDbActionLog] = useState<{
    ok: boolean;
    action: string;
    durationMs: number;
    output: string;
  } | null>(null);

  const [syncing, setSyncing] = useState(false);
  const [syncReport, setSyncReport] = useState<{
    ok: boolean;
    syncedTables: number;
    totalTables: number;
    totalRows: number;
    message: string;
    results: SyncTableResult[];
  } | null>(null);

  const [deployingVps, setDeployingVps] = useState(false);

  const refreshStatus = async () => {
    setTesting(true);
    try {
      const res = await apiFetch<SupabaseDiagnosticResult>('/api/v1/admin/settings/supabase-status');
      setStatus(res);
      if (res.supabaseUrl && !supabaseUrl) {
        setSupabaseUrl(res.supabaseUrl);
      }
      if (res.runtimeMode === 'development') {
        setDeployMode('local_dev');
      } else if (res.runtimeMode === 'production') {
        setDeployMode('production_vps');
      }
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'Unable to check database & Supabase status',
        'error'
      );
    } finally {
      setTesting(false);
    }
  };

  useEffect(() => {
    void refreshStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTestConnection = async () => {
    setTesting(true);
    try {
      const res = await apiFetch<SupabaseDiagnosticResult>('/api/v1/admin/settings/test-supabase', {
        method: 'POST',
        body: JSON.stringify({
          supabaseUrl: supabaseUrl.trim() || undefined,
          supabaseAnonKey: supabaseAnonKey.trim() || undefined,
          supabaseServiceRoleKey: supabaseServiceRoleKey.trim() || undefined,
        }),
      });
      setStatus(res);
      showToast(
        res.message,
        res.ok && (!supabaseUrl.trim() || res.supabaseReachable || res.serviceRoleVerified === true)
          ? 'success'
          : 'info'
      );
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'Supabase connection test failed',
        'error'
      );
    } finally {
      setTesting(false);
    }
  };

  const handleRunDbAction = async (action: 'migrate' | 'seed_core' | 'seed_catalog') => {
    setDbActionBusy(action);
    try {
      const res = await apiFetch<{
        ok: boolean;
        action: string;
        durationMs: number;
        output: string;
      }>('/api/v1/admin/settings/db-action', {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      setDbActionLog(res);
      showToast(
        res.ok
          ? `Completed "${action}" in ${res.durationMs}ms`
          : `Action "${action}" failed — check output log`,
        res.ok ? 'success' : 'error'
      );
      if (res.ok) {
        await refreshStatus();
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Database action failed', 'error');
    } finally {
      setDbActionBusy(null);
    }
  };

  const handleSyncToSupabase = async () => {
    setSyncing(true);
    try {
      const res = await apiFetch<NonNullable<typeof syncReport>>(
        '/api/v1/admin/settings/sync-to-supabase',
        {
          method: 'POST',
          body: JSON.stringify({
            supabaseUrl: supabaseUrl.trim() || undefined,
            supabaseServiceRoleKey: supabaseServiceRoleKey.trim() || undefined,
          }),
        }
      );
      setSyncReport(res);
      showToast(res.message, res.ok ? 'success' : 'error');
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'Sync to Self-Hosted Supabase failed',
        'error'
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleDownloadSql = async (kind: 'schema' | 'data') => {
    try {
      const endpoint =
        kind === 'schema'
          ? '/api/v1/admin/settings/supabase-schema-sql'
          : '/api/v1/admin/settings/export-data-sql';
      const res = await apiFetch<{ filename: string; sql: string }>(endpoint);
      const blob = new Blob([res.sql], { type: 'text/sql;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${res.filename}`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'SQL download failed', 'error');
    }
  };

  const handleTriggerCoolifyDeploy = async () => {
    if (!coolifyWebhookUrl.trim()) {
      showToast('Enter your Coolify Deploy Webhook URL first', 'error');
      return;
    }
    setDeployingVps(true);
    try {
      const res = await apiFetch<{ ok: boolean; status: number | null; message: string }>(
        '/api/v1/admin/settings/trigger-coolify-deploy',
        {
          method: 'POST',
          body: JSON.stringify({
            webhookUrl: coolifyWebhookUrl.trim(),
            apiToken: coolifyApiToken.trim() || undefined,
          }),
        }
      );
      showToast(res.message, res.ok ? 'success' : 'error');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Coolify deploy trigger failed', 'error');
    } finally {
      setDeployingVps(false);
    }
  };

  const envSnippet =
    deployMode === 'local_dev'
      ? [
          `# Local Docker Development Mode (docker-compose.yml)`,
          `docker compose up -d --build`,
          ``,
          `# Optional: connect local API to Contabo Self-Hosted Supabase`,
          `SUPABASE_URL=${supabaseUrl.trim() || 'https://supa.ecoblueher.com'}`,
          `SUPABASE_ANON_KEY=${supabaseAnonKey.trim() || '<SUPABASE_ANON_KEY>'}`,
          `SUPABASE_SERVICE_ROLE_KEY=${supabaseServiceRoleKey.trim() || '<SUPABASE_SERVICE_ROLE_KEY>'}`,
        ].join('\n')
      : [
          `# Production Mode (Contabo VPS — Docker Compose Override or Coolify)`,
          `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build`,
          ``,
          `# Coolify Backend (ecoblueher-api)`,
          `NODE_ENV=production`,
          `SUPABASE_URL=${supabaseUrl.trim() || 'https://supa.ecoblueher.com'}`,
          `SUPABASE_ANON_KEY=${supabaseAnonKey.trim() || '<SUPABASE_ANON_KEY>'}`,
          `SUPABASE_SERVICE_ROLE_KEY=${supabaseServiceRoleKey.trim() || '<SUPABASE_SERVICE_ROLE_KEY>'}`,
          ``,
          `# Coolify Frontend (ecoblueher-web) — public only, never put SERVICE_ROLE_KEY here`,
          `NEXT_PUBLIC_SUPABASE_URL=${supabaseUrl.trim() || 'https://supa.ecoblueher.com'}`,
          `NEXT_PUBLIC_SUPABASE_ANON_KEY=${supabaseAnonKey.trim() || '<SUPABASE_ANON_KEY>'}`,
        ].join('\n');

  return (
    <div className="space-y-6">
      {/* Top Bar: Runtime Mode & Docker Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            Self-Hosted Supabase, Docker Mode &amp; Contabo VPS Control Center
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Test Self-Hosted Supabase keys, run migrations &amp; seeds, push live data to your
            Contabo VPS, and switch between Local Docker Dev and Production configs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setDeployMode('local_dev')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
                deployMode === 'local_dev'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              Local Docker Dev
            </button>
            <button
              type="button"
              onClick={() => setDeployMode('production_vps')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
                deployMode === 'production_vps'
                  ? 'bg-white dark:bg-slate-900 text-teal-900 dark:text-teal-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Server className="w-3.5 h-3.5" />
              Production (Contabo VPS)
            </button>
          </div>

          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            data-testid="test-supabase-btn"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            {testing ? 'Testing…' : 'Test Connection'}
          </button>
        </div>
      </div>

      {/* Live Status Cards + Runtime Info */}
      {status && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500">Active Runtime</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                    status.runtimeMode === 'production'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                  }`}
                >
                  {status.runtimeMode === 'production' ? 'PRODUCTION' : 'LOCAL DEV'}
                </span>
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white truncate">
                {status.runtimeMode === 'production' ? 'Production Mode' : 'Docker Dev Mode'}
              </p>
              <p className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                {status.dbSummary || 'PostgreSQL'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500">PostgreSQL (Prisma)</span>
                {status.databaseConnected ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600" />
                )}
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {status.databaseConnected ? 'Connected' : 'Disconnected'}
              </p>
              <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                {status.dbLatencyMs !== null ? `Latency: ${status.dbLatencyMs} ms` : 'No response'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500">Supabase REST (Anon)</span>
                {status.supabaseReachable ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                )}
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {status.supabaseReachable
                  ? 'Verified'
                  : status.supabaseConfigured
                    ? `HTTP ${status.supabaseHttpStatus ?? 'ERR'}`
                    : 'Not Configured'}
              </p>
              <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                {status.supabaseLatencyMs !== null
                  ? `Latency: ${status.supabaseLatencyMs} ms`
                  : 'Enter URL + Public Key'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500">Service Role Secret</span>
                {status.serviceRoleVerified === true ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-slate-400" />
                )}
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {status.serviceRoleVerified === true
                  ? 'Verified'
                  : status.serviceRoleVerified === false
                    ? 'Rejected'
                    : 'Ready to Test'}
              </p>
              <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                Required for VPS Sync
              </p>
            </div>
          </div>

          {/* Live Database Row Counts Strip */}
          {status.tableCounts && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Live DB Rows:</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                Users: <strong>{status.tableCounts.users}</strong>
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                Categories: <strong>{status.tableCounts.categories}</strong>
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                Products: <strong>{status.tableCounts.products}</strong>
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                Orders: <strong>{status.tableCounts.orders}</strong>
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                Commissions: <strong>{status.tableCounts.commissions}</strong>
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                CMS Blocks: <strong>{status.tableCounts.homepageBlocks}</strong>
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                Coupons: <strong>{status.tableCounts.coupons}</strong>
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-medium text-slate-500">Server .env detected:</span>
            <span
              className={`px-2 py-0.5 rounded-full font-mono ${
                status.envStatus.hasSupabaseUrl
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              SUPABASE_URL: {status.envStatus.hasSupabaseUrl ? 'set' : 'unset'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full font-mono ${
                status.envStatus.hasSupabaseAnonKey
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              SUPABASE_ANON_KEY: {status.envStatus.hasSupabaseAnonKey ? 'set' : 'unset'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full font-mono ${
                status.envStatus.hasSupabaseServiceRoleKey
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              SUPABASE_SERVICE_ROLE_KEY:{' '}
              {status.envStatus.hasSupabaseServiceRoleKey ? 'set' : 'unset'}
            </span>
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace: Credentials & Sync vs Docker/Coolify Config */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-2 border-t border-slate-100 dark:border-slate-800">
        {/* Left: Self-Hosted Supabase Keys & Contabo VPS Sync */}
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Self-Hosted Supabase Credentials (Contabo VPS)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter your Contabo Supabase URL, Public Key, and Secret Key to test or push live data
              directly. Keys are never stored in browser storage.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="supabase-url" className="block text-xs font-medium mb-1">
                Supabase URL (<code className="font-mono text-[11px]">SUPABASE_URL</code>)
              </label>
              <input
                id="supabase-url"
                type="url"
                placeholder="https://supa.ecoblueher.com"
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
            </div>

            <div>
              <label htmlFor="supabase-service-key" className="block text-xs font-medium mb-1">
                Secret / Service Role Key (
                <code className="font-mono text-[11px]">SUPABASE_SERVICE_ROLE_KEY</code>)
              </label>
              <input
                id="supabase-service-key"
                type="password"
                autoComplete="off"
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... (server-only)"
                value={supabaseServiceRoleKey}
                onChange={(e) => setSupabaseServiceRoleKey(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {/* 1-Click Database & Table Operations */}
          <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div>
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                Database Tables, Seeding &amp; Contabo Sync
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Push schema tables, seed initial data, export SQL bundles, or sync live data to your
                Contabo Self-Hosted Supabase.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={Boolean(dbActionBusy)}
                onClick={() => handleRunDbAction('migrate')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-teal-800 dark:hover:bg-teal-900 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Play className="w-3 h-3" />
                {dbActionBusy === 'migrate' ? 'Pushing Tables…' : 'Push Tables (Migrate)'}
              </button>

              <button
                type="button"
                disabled={Boolean(dbActionBusy)}
                onClick={() => handleRunDbAction('seed_core')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {dbActionBusy === 'seed_core' ? 'Seeding…' : 'Seed Core (Admin & Settings)'}
              </button>

              <button
                type="button"
                disabled={Boolean(dbActionBusy)}
                onClick={() => handleRunDbAction('seed_catalog')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {dbActionBusy === 'seed_catalog' ? 'Seeding…' : 'Seed Catalog & CMS'}
              </button>

              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncToSupabase}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                {syncing ? 'Syncing to Contabo…' : 'Sync Live Data to Contabo Supabase'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleDownloadSql('schema')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-900 rounded-md cursor-pointer"
              >
                <Download className="w-3 h-3" />
                Download Schema SQL (24 Tables)
              </button>
              <button
                type="button"
                onClick={() => handleDownloadSql('data')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-900 rounded-md cursor-pointer"
              >
                <Download className="w-3 h-3" />
                Download Live Data SQL (INSERT)
              </button>
              <Link
                href="/admin/dev-space"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-50 dark:hover:bg-teal-950/50"
              >
                <ExternalLink className="w-3 h-3" />
                Open Dev Space
              </Link>
            </div>

            {dbActionLog && (
              <div className="mt-2 space-y-1">
                <p
                  className={`text-[11px] font-mono font-semibold ${
                    dbActionLog.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'
                  }`}
                >
                  [{dbActionLog.action}] {dbActionLog.ok ? 'SUCCESS' : 'FAILED'} (
                  {dbActionLog.durationMs}ms)
                </p>
                <pre className="p-2.5 rounded-md bg-slate-950 text-slate-100 text-[11px] font-mono max-h-40 overflow-auto whitespace-pre-wrap">
                  {dbActionLog.output || '(no output)'}
                </pre>
              </div>
            )}

            {syncReport && (
              <div className="mt-2 space-y-1.5">
                <p
                  className={`text-[11px] font-semibold ${
                    syncReport.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600'
                  }`}
                >
                  {syncReport.message}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {syncReport.results.map((r) => (
                    <div
                      key={r.table}
                      title={r.error || 'Synced'}
                      className={`px-2 py-1 rounded text-[11px] font-mono flex items-center justify-between gap-1 border ${
                        r.ok
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300'
                          : 'bg-red-50/70 border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300'
                      }`}
                    >
                      <span className="truncate">{r.table}</span>
                      <span>{r.ok ? `${r.rows}` : `ERR`}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Docker Mode Config + Coolify VPS Deploy Trigger */}
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {deployMode === 'local_dev'
                  ? 'Local Docker Dev Mode — Commands & .env'
                  : 'Production Mode (Contabo VPS / Coolify) — Commands & .env'}
              </p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(envSnippet);
                  showToast('Copied environment & Docker snippet', 'success');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                Copy Snippet
              </button>
            </div>
            <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
              {envSnippet}
            </pre>
          </div>

          {/* Coolify Contabo VPS 1-Click Deploy Webhook */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
            <div>
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Rocket className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                Trigger Contabo VPS Deploy (Coolify Webhook)
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Paste your Coolify Deploy Webhook URL (from Coolify → Resource → Webhooks) to
                redeploy your API or Frontend on Contabo directly from here.
              </p>
            </div>

            <div className="space-y-2.5">
              <div>
                <label htmlFor="coolify-webhook" className="block text-[11px] font-medium mb-1">
                  Coolify Deploy Webhook URL
                </label>
                <input
                  id="coolify-webhook"
                  type="url"
                  placeholder="https://coolify.yourdomain.com/api/v1/deploy?uuid=..."
                  value={coolifyWebhookUrl}
                  onChange={(e) => setCoolifyWebhookUrl(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label htmlFor="coolify-token" className="block text-[11px] font-medium mb-1">
                  Coolify API Bearer Token (Optional)
                </label>
                <input
                  id="coolify-token"
                  type="password"
                  autoComplete="off"
                  placeholder="Optional Bearer token if webhook requires auth"
                  value={coolifyApiToken}
                  onChange={(e) => setCoolifyApiToken(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
              </div>
              <button
                type="button"
                disabled={deployingVps}
                onClick={handleTriggerCoolifyDeploy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" />
                {deployingVps ? 'Triggering VPS Deploy…' : 'Trigger Contabo VPS Deploy'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
