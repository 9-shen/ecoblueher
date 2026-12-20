'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileCode2,
  GitBranch,
  KeyRound,
  Layers,
  Link2,
  Search,
  Server,
  Table2,
  Workflow,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import {
  CORE_LIB_MODULES,
  extractSchemaRelations,
  filterSchemaTables,
  generatePostgresSql,
  generatePrismaSchema,
  getTableConnections,
  PROJECT_ROUTES,
  SCHEMA_DOMAINS,
  SCHEMA_ENUMS,
  SCHEMA_TABLES,
  SYSTEM_WORKFLOWS,
  type SchemaDomainId,
  type SchemaTable,
} from '@/lib/dev-schema';
import { useApp } from '@/lib/store';

type DevSpaceTab = 'schema' | 'relations' | 'workflows' | 'ddl' | 'routes';

export function DevSpaceView() {
  const { state, showToast } = useApp();

  const [activeTab, setActiveTab] = useState<DevSpaceTab>('schema');
  const [domainFilter, setDomainFilter] = useState<SchemaDomainId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTableName, setSelectedTableName] = useState<string>('orders');
  const [erdFocusedTable, setErdFocusedTable] = useState<string>('orders');
  const [relationSearch, setRelationSearch] = useState('');
  const [ddlFormat, setDdlFormat] = useState<'supabase' | 'sql' | 'prisma'>('supabase');
  const [ddlScope, setDdlScope] = useState<'all' | string>('all');
  const [supabaseSqlFromApi, setSupabaseSqlFromApi] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ sql: string }>('/api/v1/admin/settings/supabase-schema-sql')
      .then((res) => {
        if (active && res?.sql) {
          setSupabaseSqlFromApi(res.sql);
        }
      })
      .catch(() => {
        // Fallback to generated PostgreSQL DDL when offline or non-super_admin
      });
    return () => {
      active = false;
    };
  }, []);
  const [routeAreaFilter, setRouteAreaFilter] = useState<
    'all' | 'Storefront' | 'Customer Portal' | 'Admin Back Office' | 'API Endpoint'
  >('all');
  const [routeSearch, setRouteSearch] = useState('');

  const allRelations = useMemo(() => extractSchemaRelations(SCHEMA_TABLES), []);

  const liveCounts = useMemo<Record<NonNullable<SchemaTable['liveCountKey']>, number>>(() => {
    const addresses = state.users.reduce((sum, u) => sum + u.addresses.length, 0);
    const payoutPreferences = state.users.filter((u) => Boolean(u.payoutPreference)).length;
    const productCategories = state.products.reduce((sum, p) => sum + p.categoryIds.length, 0);
    const productAttributes = state.products.reduce(
      (sum, p) => sum + (p.attributes?.length ?? 0),
      0
    );
    const productVariations = state.products.reduce(
      (sum, p) => sum + (p.variations?.length ?? 0),
      0
    );
    const orderItems = state.orders.reduce((sum, o) => sum + o.items.length, 0);
    const orderNotes = state.orders.reduce((sum, o) => sum + o.notes.length, 0);

    return {
      users: state.users.length,
      addresses,
      payoutPreferences,
      categories: state.categories.length,
      products: state.products.length,
      productCategories,
      productAttributes,
      productVariations,
      coupons: state.coupons.length,
      orders: state.orders.length,
      orderItems,
      orderNotes,
      affiliateLinks: state.affiliateLinks.length,
      mlmLevels: state.mlmLevels.length,
      categoryMlmRules: state.settings.categoryMlmRules?.length ?? 0,
      commissions: state.commissions.length,
      walletTransactions: state.walletTransactions.length,
      payoutRequests: state.payoutRequests.length,
      paymentGateways: state.paymentGateways.length,
      slides: state.slides.length,
      homepageBlocks: state.homepageBlocks.length,
      pages: state.pages.length,
      contactMessages: state.contactMessages.length,
      settings: 1,
    };
  }, [state]);

  const totalLiveRecords = useMemo(
    () => Object.values(liveCounts).reduce((sum, n) => sum + n, 0),
    [liveCounts]
  );

  const filteredTables = useMemo(
    () => filterSchemaTables(SCHEMA_TABLES, { search: searchQuery, domain: domainFilter }),
    [searchQuery, domainFilter]
  );

  const activeTable = useMemo(() => {
    const exact = filteredTables.find((t) => t.name === selectedTableName);
    if (exact) return exact;
    return filteredTables[0] ?? SCHEMA_TABLES[0];
  }, [filteredTables, selectedTableName]);

  const activeConnections = useMemo(
    () => getTableConnections(activeTable.name, allRelations),
    [activeTable.name, allRelations]
  );

  const erdConnections = useMemo(
    () => getTableConnections(erdFocusedTable, allRelations),
    [erdFocusedTable, allRelations]
  );

  const erdConnectedTableSet = useMemo(() => {
    const set = new Set<string>([erdFocusedTable]);
    for (const r of erdConnections.outgoing) set.add(r.toTable);
    for (const r of erdConnections.incoming) set.add(r.fromTable);
    return set;
  }, [erdFocusedTable, erdConnections]);

  const filteredRelations = useMemo(() => {
    const q = relationSearch.trim().toLowerCase();
    if (!q) return allRelations;
    return allRelations.filter((r) =>
      `${r.fromTable} ${r.fromColumn} ${r.toTable} ${r.toColumn} ${r.label} ${r.onDelete}`
        .toLowerCase()
        .includes(q)
    );
  }, [allRelations, relationSearch]);

  const supabaseReadySql = useMemo(() => {
    if (supabaseSqlFromApi) return supabaseSqlFromApi;
    return [
      '-- ============================================================================',
      '-- EcoBlueHer E-Commerce — PostgreSQL Schema for Self-Hosted Supabase',
      '-- Target Database : postgres (Supabase default) | Schema: public',
      '-- ============================================================================',
      'SET search_path TO public;',
      '',
      generatePostgresSql(SCHEMA_TABLES, SCHEMA_ENUMS),
      '',
      "NOTIFY pgrst, 'reload schema';",
      '',
    ].join('\n');
  }, [supabaseSqlFromApi]);

  const generatedDdl = useMemo(() => {
    if (ddlFormat === 'supabase') {
      return supabaseReadySql;
    }
    const targetTables =
      ddlScope === 'all'
        ? SCHEMA_TABLES
        : SCHEMA_TABLES.filter((t) => t.name === ddlScope);
    const targetEnums = ddlScope === 'all' ? SCHEMA_ENUMS : [];
    return ddlFormat === 'sql'
      ? generatePostgresSql(targetTables, targetEnums)
      : generatePrismaSchema(targetTables, targetEnums);
  }, [ddlFormat, ddlScope, supabaseReadySql]);

  const filteredRoutes = useMemo(() => {
    const q = routeSearch.trim().toLowerCase();
    return PROJECT_ROUTES.filter((r) => {
      if (routeAreaFilter !== 'all' && r.area !== routeAreaFilter) return false;
      if (!q) return true;
      return `${r.path} ${r.area} ${r.purpose} ${r.keyTables.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [routeAreaFilter, routeSearch]);

  const domainMap = useMemo(
    () => new Map(SCHEMA_DOMAINS.map((d) => [d.id, d])),
    []
  );

  const jumpToTable = (tableName: string) => {
    setDomainFilter('all');
    setSearchQuery('');
    setSelectedTableName(tableName);
    setErdFocusedTable(tableName);
    setActiveTab('schema');
  };

  const handleCopyDdl = async () => {
    try {
      await navigator.clipboard.writeText(generatedDdl);
      setCopiedCode(true);
      showToast(
        ddlFormat === 'supabase'
          ? 'Self-Hosted Supabase SQL copied — paste into Supabase SQL Editor'
          : ddlFormat === 'sql'
            ? 'PostgreSQL DDL copied to clipboard'
            : 'Prisma schema copied to clipboard',
        'success'
      );
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      showToast('Unable to access clipboard in this browser', 'error');
    }
  };

  const triggerTextDownload = (content: string, fileName: string) => {
    const blob = new Blob([content], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${fileName}`, 'success');
  };

  const handleDownloadDdl = () => {
    if (ddlFormat === 'supabase') {
      triggerTextDownload(supabaseReadySql, 'ecoblueher-supabase-schema.sql');
      return;
    }
    const ext = ddlFormat === 'sql' ? 'sql' : 'prisma';
    const fileName =
      ddlScope === 'all'
        ? `ecoblueher-schema.${ext}`
        : `ecoblueher-${ddlScope}.${ext}`;
    triggerTextDownload(generatedDdl, fileName);
  };

  const tabs: Array<{ id: DevSpaceTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'schema', label: 'Schema & Tables', icon: Table2 },
    { id: 'relations', label: 'Relations & ERD', icon: GitBranch },
    { id: 'workflows', label: 'How It Works', icon: Workflow },
    { id: 'ddl', label: 'SQL & Prisma DDL', icon: FileCode2 },
    { id: 'routes', label: 'Routes & Modules', icon: Server },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-teal-800 dark:text-teal-400">
            Architecture &amp; Data Blueprint
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-slate-900 dark:text-slate-100">
            Dev Space
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Complete relational schema, foreign-key relationships, business engine workflows, and
            exportable PostgreSQL / Prisma DDL for {state.settings.storeName}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => triggerTextDownload(supabaseReadySql, 'ecoblueher-supabase-schema.sql')}
            data-testid="download-supabase-sql-btn"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Supabase SQL
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('ddl');
              setDdlFormat('supabase');
              setDdlScope('all');
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            SQL &amp; Prisma DDL
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Normalized Tables</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {SCHEMA_TABLES.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across {SCHEMA_DOMAINS.length} domains</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Foreign Key Relations</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-teal-800 dark:text-teal-400">
            {allRelations.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Incl. {allRelations.filter((r) => r.selfReferencing).length} tree self-joins
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Domain Enums</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {SCHEMA_ENUMS.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Synced with lib/types.ts</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Live Rows in Store</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {totalLiveRecords.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {liveCounts.products} products · {liveCounts.orders} orders
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pure Domain Engines</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {CORE_LIB_MODULES.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {CORE_LIB_MODULES.filter((m) => m.hasUnitTests).length} unit-tested modules
          </p>
        </div>
      </div>

      {/* Primary Workspace Tabs */}
      <div
        role="tablist"
        aria-label="Dev Space sections"
        className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors cursor-pointer ${
                active
                  ? 'border-teal-800 dark:border-teal-400 text-teal-900 dark:text-teal-300'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SCHEMA & TABLES */}
      {activeTab === 'schema' && (
        <div className="space-y-6">
          {/* Domain Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDomainFilter('all')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                domainFilter === 'all'
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-teal-800 dark:border-teal-800'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              All Domains ({SCHEMA_TABLES.length})
            </button>
            {SCHEMA_DOMAINS.map((dom) => {
              const count = SCHEMA_TABLES.filter((t) => t.domain === dom.id).length;
              const active = domainFilter === dom.id;
              return (
                <button
                  key={dom.id}
                  type="button"
                  onClick={() => setDomainFilter(dom.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-teal-800 dark:border-teal-800'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: dom.dotColor }}
                  />
                  <span>
                    {dom.label} ({count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Master-Detail Explorer */}
          <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-5 items-start">
            {/* Table Sidebar List */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-3.5 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Tables ({filteredTables.length})
                  </span>
                  <span className="text-xs font-mono text-slate-400">live rows</span>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter tables or columns..."
                    aria-label="Filter schema tables or columns"
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-800"
                  />
                </div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[680px] overflow-y-auto">
                {filteredTables.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500 text-center">
                    No tables match &ldquo;{searchQuery}&rdquo;.
                  </p>
                ) : (
                  filteredTables.map((table) => {
                    const isSelected = table.name === activeTable.name;
                    const dom = domainMap.get(table.domain);
                    const count = table.liveCountKey ? liveCounts[table.liveCountKey] : 0;
                    const fkCount = table.columns.filter((c) => Boolean(c.references)).length;
                    return (
                      <button
                        key={table.name}
                        type="button"
                        onClick={() => {
                          setSelectedTableName(table.name);
                          setErdFocusedTable(table.name);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 flex items-start justify-between gap-2.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-teal-50/70 dark:bg-teal-950/30 border-l-2 border-l-teal-800 dark:border-l-teal-400'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: dom?.dotColor ?? '#64748B' }}
                            />
                            <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {table.name}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {table.displayName} · {table.columns.length} cols
                            {fkCount > 0 ? ` · ${fkCount} FK` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 tabular-nums">
                          {count}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Table Detail Inspector */}
            <div className="min-w-0 space-y-5">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-mono text-xl font-semibold text-slate-900 dark:text-white">
                        {activeTable.name}
                      </h2>
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded border ${
                          domainMap.get(activeTable.domain)?.accentClass ?? ''
                        }`}
                      >
                        {domainMap.get(activeTable.domain)?.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                      {activeTable.summary}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        TS Interface:{' '}
                        <code className="font-mono text-slate-800 dark:text-slate-200">
                          {activeTable.tsInterface}
                        </code>
                      </span>
                      {activeTable.storageKey && (
                        <span>
                          Store Path:{' '}
                          <code className="font-mono text-slate-800 dark:text-slate-200">
                            {activeTable.storageKey}
                          </code>
                        </span>
                      )}
                      <span>
                        Live Rows:{' '}
                        <strong className="font-mono text-slate-900 dark:text-white">
                          {activeTable.liveCountKey ? liveCounts[activeTable.liveCountKey] : 0}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setDdlScope(activeTable.name);
                      setDdlFormat('sql');
                      setActiveTab('ddl');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-900 dark:text-teal-300 border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 hover:bg-teal-100/70 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    View Table SQL
                  </button>
                </div>

                {/* Columns Table */}
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full table-fixed text-left border-collapse text-xs min-w-[640px]">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="w-[22%] py-2.5 pr-3 font-medium">Column</th>
                        <th className="w-[19%] py-2.5 px-2.5 font-medium">SQL / TS Type</th>
                        <th className="w-[21%] py-2.5 px-2.5 font-medium">Constraints / FK</th>
                        <th className="w-[38%] py-2.5 pl-2.5 font-medium">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {activeTable.columns.map((col) => (
                        <tr key={col.name} className="align-top">
                          <td className="py-2.5 pr-3 font-mono font-medium text-slate-900 dark:text-slate-100 break-words">
                            {col.name}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-slate-600 dark:text-slate-300 break-words">
                            <div>{col.sqlType}</div>
                            <div className="text-[11px] text-slate-400 break-words">{col.tsType}</div>
                          </td>
                          <td className="py-2.5 px-2.5">
                            <div className="flex flex-wrap gap-1">
                              {col.primaryKey && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-mono text-[10px] font-semibold">
                                  <KeyRound className="w-2.5 h-2.5" />
                                  PK
                                </span>
                              )}
                              {col.unique && !col.primaryKey && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 font-mono text-[10px]">
                                  UNIQUE
                                </span>
                              )}
                              {col.nullable ? (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono text-[10px]">
                                  NULL
                                </span>
                              ) : (
                                !col.primaryKey && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[10px]">
                                    NOT NULL
                                  </span>
                                )
                              )}
                              {col.references && (
                                <button
                                  type="button"
                                  onClick={() => jumpToTable(col.references!.table)}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:underline font-mono text-[10px] cursor-pointer max-w-full truncate"
                                  title={`${col.references.table}.${col.references.column}`}
                                >
                                  <Link2 className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate">
                                    {col.references.table}.{col.references.column}
                                  </span>
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 pl-2.5 text-slate-600 dark:text-slate-400 leading-relaxed break-words">
                            {col.description}
                            {col.defaultValue !== undefined && (
                              <span className="ml-1.5 text-[11px] font-mono text-slate-400">
                                (default: {col.defaultValue})
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Indexes & Relationships Footer */}
                <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Indexes &amp; Keys
                    </h3>
                    <ul className="mt-2 space-y-1.5">
                      {activeTable.indexes.map((idx) => (
                        <li
                          key={idx}
                          className="font-mono text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 rounded border border-slate-200/70 dark:border-slate-800"
                        >
                          {idx}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Direct Relations ({activeConnections.outgoing.length} out ·{' '}
                      {activeConnections.incoming.length} in)
                    </h3>
                    <div className="mt-2 space-y-1.5">
                      {activeConnections.outgoing.length === 0 &&
                      activeConnections.incoming.length === 0 ? (
                        <p className="text-xs text-slate-500">Standalone configuration table.</p>
                      ) : (
                        <>
                          {activeConnections.outgoing.map((rel) => (
                            <button
                              key={rel.id}
                              type="button"
                              onClick={() => jumpToTable(rel.toTable)}
                              className="w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 hover:border-teal-700 text-xs bg-slate-50/70 dark:bg-slate-800/40 cursor-pointer"
                            >
                              <span className="font-mono text-slate-800 dark:text-slate-200 truncate">
                                {rel.fromColumn} →{' '}
                                <span className="text-teal-800 dark:text-teal-400">
                                  {rel.toTable}.{rel.toColumn}
                                </span>
                              </span>
                              <span className="font-mono text-[10px] text-slate-500 shrink-0">
                                {rel.cardinality} · {rel.onDelete}
                              </span>
                            </button>
                          ))}
                          {activeConnections.incoming.map((rel) => (
                            <button
                              key={rel.id}
                              type="button"
                              onClick={() => jumpToTable(rel.fromTable)}
                              className="w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 hover:border-sky-600 text-xs bg-white dark:bg-slate-900 cursor-pointer"
                            >
                              <span className="font-mono text-slate-700 dark:text-slate-300 truncate">
                                <span className="text-sky-700 dark:text-sky-400">
                                  {rel.fromTable}.{rel.fromColumn}
                                </span>{' '}
                                → {rel.toColumn}
                              </span>
                              <span className="font-mono text-[10px] text-slate-500 shrink-0">
                                incoming
                              </span>
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Enum Reference Grid */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      Database Enums &amp; Union Types ({SCHEMA_ENUMS.length})
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Canonical status, role, policy, and gateway values enforced in lib/types.ts.
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {SCHEMA_ENUMS.map((en) => (
                    <div
                      key={en.name}
                      className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <code className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {en.name}
                        </code>
                        <span className="font-mono text-[11px] text-slate-500">{en.tsType}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {en.description}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {en.values.map((val) => (
                          <code
                            key={val}
                            className="px-1.5 py-0.5 text-[11px] font-mono rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                          >
                            {val}
                          </code>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RELATIONS & ERD */}
      {activeTab === 'relations' && (
        <div className="space-y-6">
          {/* Interactive Domain Map */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Interactive Entity-Relationship Map
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any table node below to highlight its directly connected parent &amp; child
                  tables across all 6 domains.
                </p>
              </div>
              <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                Focused:{' '}
                <span className="font-semibold text-teal-800 dark:text-teal-400">
                  {erdFocusedTable}
                </span>{' '}
                ({erdConnections.outgoing.length} outgoing · {erdConnections.incoming.length}{' '}
                incoming)
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {SCHEMA_DOMAINS.map((dom) => {
                const domTables = SCHEMA_TABLES.filter((t) => t.domain === dom.id);
                return (
                  <div
                    key={dom.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4"
                  >
                    <div className="flex items-center gap-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-800">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: dom.dotColor }}
                      />
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        {dom.label}
                      </h3>
                    </div>
                    <div className="mt-3 space-y-2">
                      {domTables.map((t) => {
                        const isFocused = t.name === erdFocusedTable;
                        const isRelated = erdConnectedTableSet.has(t.name);
                        const rels = allRelations.filter(
                          (r) => r.fromTable === t.name || r.toTable === t.name
                        );
                        return (
                          <button
                            key={t.name}
                            type="button"
                            onClick={() => setErdFocusedTable(t.name)}
                            className={`w-full text-left p-2.5 rounded-md border transition-all cursor-pointer ${
                              isFocused
                                ? 'bg-teal-800 text-white border-teal-800 shadow-xs'
                                : isRelated
                                  ? 'bg-white dark:bg-slate-900 border-teal-500/70 text-slate-900 dark:text-slate-100'
                                  : 'bg-white/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 opacity-70 hover:opacity-100'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold">{t.name}</span>
                              <span
                                className={`font-mono text-[10px] ${
                                  isFocused ? 'text-teal-100' : 'text-slate-400'
                                }`}
                              >
                                {rels.length} {rels.length === 1 ? 'link' : 'links'}
                              </span>
                            </div>
                            <p
                              className={`mt-0.5 text-[11px] truncate ${
                                isFocused ? 'text-teal-100/90' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {t.columns.filter((c) => c.primaryKey).map((c) => `PK:${c.name}`).join(', ')}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Focused Node Connections Breakdown */}
            <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Outgoing References from <code className="font-mono text-slate-900 dark:text-white">{erdFocusedTable}</code>
                </h3>
                <div className="mt-3 space-y-2">
                  {erdConnections.outgoing.length === 0 ? (
                    <p className="text-xs text-slate-500">No outgoing foreign keys.</p>
                  ) : (
                    erdConnections.outgoing.map((rel) => (
                      <div
                        key={rel.id}
                        className="flex items-start justify-between gap-3 text-xs p-2.5 rounded bg-slate-50 dark:bg-slate-800/60"
                      >
                        <div>
                          <div className="font-mono text-slate-900 dark:text-slate-100">
                            {rel.fromTable}.{rel.fromColumn} →{' '}
                            <button
                              type="button"
                              onClick={() => setErdFocusedTable(rel.toTable)}
                              className="text-teal-800 dark:text-teal-400 hover:underline font-semibold cursor-pointer"
                            >
                              {rel.toTable}.{rel.toColumn}
                            </button>
                          </div>
                          <p className="mt-0.5 text-slate-500 dark:text-slate-400">{rel.label}</p>
                        </div>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                          {rel.cardinality} · {rel.onDelete}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Incoming References to <code className="font-mono text-slate-900 dark:text-white">{erdFocusedTable}</code>
                </h3>
                <div className="mt-3 space-y-2">
                  {erdConnections.incoming.length === 0 ? (
                    <p className="text-xs text-slate-500">No child tables reference this table.</p>
                  ) : (
                    erdConnections.incoming.map((rel) => (
                      <div
                        key={rel.id}
                        className="flex items-start justify-between gap-3 text-xs p-2.5 rounded bg-slate-50 dark:bg-slate-800/60"
                      >
                        <div>
                          <div className="font-mono text-slate-900 dark:text-slate-100">
                            <button
                              type="button"
                              onClick={() => setErdFocusedTable(rel.fromTable)}
                              className="text-sky-700 dark:text-sky-400 hover:underline font-semibold cursor-pointer"
                            >
                              {rel.fromTable}.{rel.fromColumn}
                            </button>{' '}
                            → {rel.toTable}.{rel.toColumn}
                          </div>
                          <p className="mt-0.5 text-slate-500 dark:text-slate-400">{rel.label}</p>
                        </div>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                          {rel.cardinality} · {rel.onDelete}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Complete Foreign-Key Matrix */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Foreign Key Relationship Matrix ({filteredRelations.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every referential constraint, cardinality, and ON DELETE integrity rule.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={relationSearch}
                  onChange={(e) => setRelationSearch(e.target.value)}
                  placeholder="Search relations..."
                  aria-label="Search foreign key relations"
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2.5 pr-3 font-medium">Child Table.Column</th>
                    <th className="py-2.5 px-3 font-medium">Parent Table.Column</th>
                    <th className="py-2.5 px-3 font-medium">Cardinality</th>
                    <th className="py-2.5 px-3 font-medium">ON DELETE</th>
                    <th className="py-2.5 pl-3 font-medium">Semantic Meaning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredRelations.map((rel) => (
                    <tr key={rel.id}>
                      <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => jumpToTable(rel.fromTable)}
                          className="text-slate-900 dark:text-slate-100 hover:text-teal-800 dark:hover:text-teal-400 hover:underline cursor-pointer"
                        >
                          {rel.fromTable}.{rel.fromColumn}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => jumpToTable(rel.toTable)}
                          className="text-teal-800 dark:text-teal-400 hover:underline cursor-pointer"
                        >
                          {rel.toTable}.{rel.toColumn}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {rel.cardinality}
                        {rel.selfReferencing ? ' (self)' : ''}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {rel.onDelete}
                      </td>
                      <td className="py-2.5 pl-3 text-slate-600 dark:text-slate-400">
                        {rel.label}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: HOW IT WORKS */}
      {activeTab === 'workflows' && (
        <div className="space-y-6">
          {/* High-Level Architecture Overview */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-start gap-3">
              <Layers className="w-5 h-5 text-teal-800 dark:text-teal-400 mt-0.5 shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  System Architecture &amp; Data Flow Overview
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  ecoblueher is built on Next.js App Router with TypeScript and a decoupled
                  pure-domain architecture. All business calculations (retail &amp; wholesale
                  totals, post-placement admin order editing, server-side shop pagination, variable
                  SKU swatches, CMS product card themes &amp; Shop mega menu, % or fixed Affiliate
                  commissions, category-based Referral Program tiers, isolated per-program payouts,
                  combined Shop with Wallet waterfall, and 2nd+ order cashback) live in testable{' '}
                  <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    lib/*.ts
                  </code>{' '}
                  modules, while{' '}
                  <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    lib/store.tsx
                  </code>{' '}
                  orchestrates state mutations, localStorage persistence, and idempotent migrations.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-4 gap-3">
              {[
                {
                  step: 'Layer 1',
                  title: 'UI Surfaces',
                  desc: 'Responsive Storefront (Mega Menu + CMS Theme), Customer Portal (/account/*), and RBAC Admin Back Office (/admin/*).',
                },
                {
                  step: 'Layer 2',
                  title: 'State & Hybrid APIs',
                  desc: 'AppProvider context + SSR pages + /api/shop/products, /api/admin/* & live exchange-rate endpoints.',
                },
                {
                  step: 'Layer 3',
                  title: 'Pure Domain Engines',
                  desc: `${CORE_LIB_MODULES.length} decoupled TypeScript modules (${CORE_LIB_MODULES.filter((m) => m.hasUnitTests).length} unit-tested via node:test).`,
                },
                {
                  step: 'Layer 4',
                  title: 'Persistence & Schema',
                  desc: `${SCHEMA_TABLES.length} normalized tables & ${SCHEMA_ENUMS.length} enums ready to map 1:1 to PostgreSQL / Prisma via DDL export.`,
                },
              ].map((layer, idx) => (
                <div
                  key={layer.step}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 relative"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-teal-800 dark:text-teal-400">
                      {layer.step}
                    </span>
                    {idx < 3 && (
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden md:block" />
                    )}
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {layer.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {layer.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Detailed Subsystem Workflows */}
          <div className="space-y-4">
            {SYSTEM_WORKFLOWS.map((wf) => (
              <section
                key={wf.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="text-xs font-mono text-teal-800 dark:text-teal-400">
                      {wf.category}
                    </span>
                    <h3 className="mt-0.5 text-lg font-semibold text-slate-900 dark:text-white">
                      {wf.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{wf.summary}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0 md:max-w-xs md:justify-end">
                    {wf.tablesTouched.map((tbl) => (
                      <button
                        key={tbl}
                        type="button"
                        onClick={() => jumpToTable(tbl)}
                        className="px-2 py-0.5 text-[11px] font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-teal-700 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer"
                      >
                        {tbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {wf.steps.map((st, idx) => (
                    <div
                      key={st.title}
                      className="p-4 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-900 dark:bg-teal-800 text-white font-mono text-[11px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {st.title}
                        </h4>
                      </div>
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {st.detail}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-teal-800 dark:text-teal-400" />
                      Key Invariants &amp; Safeguards
                    </p>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                      {wf.rules.map((rule) => (
                        <li key={rule}>{rule}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="shrink-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Source Modules
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {wf.modules.map((mod) => (
                        <code
                          key={mod}
                          className="px-2 py-0.5 text-[11px] font-mono rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                        >
                          {mod}
                        </code>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: SQL & PRISMA DDL */}
      {activeTab === 'ddl' && (
        <div className="space-y-4">
          {/* 3-Step Self-Hosted Supabase Import Banner */}
          <div className="bg-teal-950/5 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/70 rounded-xl p-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono font-semibold text-teal-800 dark:text-teal-400 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  1-Click Self-Hosted Supabase Import (Default <code className="font-mono">postgres</code> DB)
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  1. Download or copy <code className="font-mono">ecoblueher-supabase-schema.sql</code> below ·
                  2. Open <strong>Supabase Studio → SQL Editor → New Query</strong> ·
                  3. Paste &amp; click <strong>Run</strong> to create all 24 tables, 19 enums &amp; indexes, then verify in{' '}
                  <Link href="/admin/settings" className="text-teal-800 dark:text-teal-300 underline font-medium">
                    Settings → Supabase &amp; Database
                  </Link>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerTextDownload(supabaseReadySql, 'ecoblueher-supabase-schema.sql')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Download ecoblueher-supabase-schema.sql
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="DDL output format"
                  className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setDdlFormat('supabase');
                      setDdlScope('all');
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                      ddlFormat === 'supabase'
                        ? 'bg-white dark:bg-slate-900 text-teal-900 dark:text-teal-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Supabase Import SQL (Exact Prisma)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDdlFormat('sql')}
                    className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                      ddlFormat === 'sql'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    PostgreSQL DDL (.sql)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDdlFormat('prisma')}
                    className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                      ddlFormat === 'prisma'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Prisma Schema (.prisma)
                  </button>
                </div>

                {ddlFormat !== 'supabase' && (
                  <select
                    value={ddlScope}
                    onChange={(e) => setDdlScope(e.target.value)}
                    aria-label="Filter DDL by table"
                    className="px-3 py-1.5 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-200"
                  >
                    <option value="all">Full Schema ({SCHEMA_TABLES.length} tables + enums)</option>
                    {SCHEMA_TABLES.map((t) => (
                      <option key={t.name} value={t.name}>
                        Single table: {t.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyDdl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadDdl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {ddlFormat === 'supabase'
                      ? 'Download Supabase .sql'
                      : `Download .${ddlFormat === 'sql' ? 'sql' : 'prisma'}`}
                  </span>
                </button>
              </div>
            </div>

            <pre className="p-5 text-xs font-mono leading-relaxed text-slate-100 bg-slate-950 overflow-x-auto max-h-[680px] overflow-y-auto">
              <code>{generatedDdl}</code>
            </pre>
          </div>
        </div>
      )}

      {/* TAB 5: ROUTES & MODULES */}
      {activeTab === 'routes' && (
        <div className="space-y-6">
          {/* App Routes & APIs */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Application Routes &amp; API Endpoints ({filteredRoutes.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every Next.js App Router page and server API route mapped to its underlying tables.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={routeAreaFilter}
                  onChange={(e) =>
                    setRouteAreaFilter(
                      e.target.value as
                        | 'all'
                        | 'Storefront'
                        | 'Customer Portal'
                        | 'Admin Back Office'
                        | 'API Endpoint'
                    )
                  }
                  aria-label="Filter routes by surface"
                  className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-200"
                >
                  <option value="all">All Surfaces</option>
                  <option value="Storefront">Storefront</option>
                  <option value="Customer Portal">Customer Portal</option>
                  <option value="Admin Back Office">Admin Back Office</option>
                  <option value="API Endpoint">API Endpoint</option>
                </select>
                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={routeSearch}
                    onChange={(e) => setRouteSearch(e.target.value)}
                    placeholder="Search route or table..."
                    aria-label="Search routes"
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2.5 pr-3 font-medium">Route / Endpoint</th>
                    <th className="py-2.5 px-3 font-medium">Surface</th>
                    <th className="py-2.5 px-3 font-medium">Purpose</th>
                    <th className="py-2.5 pl-3 font-medium">Primary Tables</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredRoutes.map((route) => {
                    const isNavigable = !route.path.includes('[') && route.area !== 'API Endpoint';
                    return (
                      <tr key={route.path} className="align-top">
                        <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                          {isNavigable ? (
                            <Link
                              href={route.path}
                              className="inline-flex items-center gap-1 text-teal-800 dark:text-teal-400 hover:underline font-medium"
                            >
                              <span>{route.path}</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          ) : (
                            <span className="text-slate-900 dark:text-slate-100 font-medium">
                              {route.method ? `${route.method} ` : ''}
                              {route.path}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {route.area}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 min-w-[260px]">
                          {route.purpose}
                        </td>
                        <td className="py-2.5 pl-3">
                          <div className="flex flex-wrap gap-1">
                            {route.keyTables.map((tbl) => (
                              <button
                                key={tbl}
                                type="button"
                                onClick={() => jumpToTable(tbl)}
                                className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-teal-800 dark:hover:text-teal-400 cursor-pointer"
                              >
                                {tbl}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Core Domain Engines */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <Database className="w-4 h-4 text-teal-800 dark:text-teal-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Core Domain Library Modules ({CORE_LIB_MODULES.length})
              </h2>
            </div>
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              {CORE_LIB_MODULES.map((mod) => (
                <div
                  key={mod.file}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <code className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {mod.file}
                      </code>
                      <span className="text-[10px] font-mono text-slate-500 uppercase">
                        {mod.domain}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {mod.purpose}
                    </p>
                  </div>
                  {mod.hasUnitTests && (
                    <span className="shrink-0 text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      tested
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
