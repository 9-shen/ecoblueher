'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Banknote,
  BarChart3,
  Code2,
  Coins,
  CreditCard,
  ExternalLink,
  FolderTree,
  Gift,
  GitBranch,
  LayoutDashboard,
  LayoutTemplate,
  Link2,
  LogOut,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  PiggyBank,
  Settings,
  ShoppingCart,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo, useDynamicFavicon } from '@/components/BrandLogo';
import { SUPPORTED_CURRENCIES } from '@/lib/exchange-rates';
import { mergeDashboardTheme } from '@/lib/storefront-theme';
import { useApp } from '@/lib/store';

const ADMIN_NAV = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/products', label: 'Products', icon: Package },
  { href: '/admin/categories', label: 'Categories', icon: FolderTree },
  { href: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { href: '/admin/customers', label: 'Customers', icon: Users },
  { href: '/admin/payments', label: 'Payments & Payouts', icon: CreditCard },
  { href: '/admin/affiliate', label: 'Affiliate Program', icon: Link2 },
  { href: '/admin/affiliate-payouts', label: 'Affiliate Payouts', icon: Banknote },
  { href: '/admin/mlm', label: 'Referral Program', icon: GitBranch },
  { href: '/admin/mlm-payouts', label: 'Referral Payouts', icon: Coins },
  { href: '/admin/cashback', label: 'Cashback Program', icon: Gift },
  { href: '/admin/cashback-payouts', label: 'Cashback Payouts', icon: PiggyBank },
  { href: '/admin/cms', label: 'CMS & Appearance', icon: LayoutTemplate },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
  { href: '/admin/dev-space', label: 'Dev Space', icon: Code2 },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    hydrated,
    state,
    currentUser,
    loginAsDemoUser,
    logout,
    currency,
    setCurrency,
    exchangeRates,
    darkMode,
    toggleDarkMode,
  } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  useDynamicFavicon();

  const isAdmin =
    currentUser?.role === 'super_admin' ||
    currentUser?.role === 'manager' ||
    currentUser?.role === 'support';

  const currentSection =
    pathname === '/admin/products/new'
      ? 'New Product'
      : pathname.startsWith('/admin/products/') && pathname.endsWith('/edit')
        ? 'Edit Product'
        : pathname === '/admin/orders/new'
          ? 'New Order'
          : pathname.startsWith('/admin/orders/')
            ? 'Order Details'
            : pathname === '/admin/customers/new'
              ? 'New Customer'
              : pathname.startsWith('/admin/customers/') && pathname.endsWith('/edit')
                ? 'Edit Customer'
                : pathname.startsWith('/admin/customers/')
                  ? 'Customer Profile'
                  : (ADMIN_NAV.find((item) => item.href === pathname)?.label ?? 'Dashboard');

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        Loading back office...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] dark:bg-slate-950 px-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
          <p className="text-xs font-mono text-teal-800 dark:text-teal-400">RBAC Access Check</p>
          <h1 className="mt-2 font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Admin Back Office
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Sign in with a Super Admin or Manager account to manage catalog, orders, payments,
            affiliate rules, and Referral tiers.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => loginAsDemoUser('u-admin')}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
            >
              Sign In as Super Admin (Karim El Fassi)
            </button>
            <div className="flex items-center justify-center gap-4 text-xs text-slate-500 pt-2">
              <Link href="/login" className="hover:text-slate-900 dark:hover:text-white underline">
                Use Login Form
              </Link>
              <Link href="/" className="hover:text-slate-900 dark:hover:text-white underline">
                Return to Storefront
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const dashTheme = mergeDashboardTheme(state.settings.storefrontTheme?.dashboardTheme);
  const dashCssVars = {
    '--dash-sidebar-bg': dashTheme.sidebarBg,
    '--dash-active-bg': dashTheme.sidebarActiveBg,
    '--dash-active-text': dashTheme.sidebarActiveText,
    '--dash-hover-bg': dashTheme.sidebarHoverBg,
    '--dash-hover-text': dashTheme.sidebarHoverText,
    '--dash-btn-bg': dashTheme.buttonBg,
    '--dash-btn-hover': dashTheme.buttonHoverBg,
    '--dash-link': dashTheme.linkColor,
    '--dash-link-hover': dashTheme.linkHoverColor,
    '--dash-accent-soft': dashTheme.accentSoftBg,
  } as React.CSSProperties;

  const renderNavLinks = (onSelect?: () => void) => (
    <nav aria-label="Admin navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === '/admin/products'
            ? pathname === '/admin/products' || pathname.startsWith('/admin/products/')
            : item.href === '/admin/orders'
              ? pathname === '/admin/orders' || pathname.startsWith('/admin/orders/')
              : item.href === '/admin/customers'
                ? pathname === '/admin/customers' || pathname.startsWith('/admin/customers/')
                : pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onSelect}
            title={collapsed ? item.label : undefined}
            className={`flex items-center gap-3 px-3 py-2 text-sm rounded-lg whitespace-nowrap ${
              active ? 'admin-nav-link-active' : 'admin-nav-link'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div
      style={dashCssVars}
      className="admin-themed min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
    >
      {/* Desktop Sidebar */}
      <aside
        className={`admin-sidebar hidden lg:flex flex-col shrink-0 border-r border-slate-200 dark:border-slate-800 transition-all duration-150 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          {!collapsed && (
            <Link
              href="/admin"
              className="inline-flex items-center min-w-0"
            >
              <BrandLogo maxHeight={36} textClassName="font-display text-lg font-semibold text-slate-900 dark:text-white whitespace-nowrap truncate" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {renderNavLinks()}

        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          {!collapsed && (
            <div className="px-2 pb-2 text-xs">
              <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                {currentUser.name}
              </p>
              <p className="text-slate-500 dark:text-slate-400 capitalize">
                {currentUser.role.replace('_', ' ')}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              logout();
              router.push('/');
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800">
            <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {state.settings.storeName}
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close admin menu"
                className="p-2 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Top Bar */}
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="admin-accent-pill px-2 py-0.5 rounded-full text-[11px] font-semibold hidden sm:inline">
                Admin
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentSection}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="Admin display currency"
              data-testid="admin-currency-switcher"
              title={`Base: MAD · 1 MAD = €${exchangeRates.rates.EUR.toFixed(4)} · $${exchangeRates.rates.USD.toFixed(4)} (${exchangeRates.provider})`}
              className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md"
            >
              {SUPPORTED_CURRENCIES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  aria-pressed={currency === code}
                  data-testid={`admin-currency-${code}`}
                  className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
                    currency === code
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md whitespace-nowrap shrink-0"
            >
              <span>View Storefront</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
