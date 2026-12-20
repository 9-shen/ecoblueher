'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  ChevronDown,
  Menu,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { formatMoney, getEffectiveProductPrice } from '@/lib/commission-engine';
import { mergeShopMegaMenuConfig, resolveMegaMenuCategories } from '@/lib/mega-menu';
import { formatVariationLabel, getEffectiveVariationPrice } from '@/lib/product-variants';
import { useApp } from '@/lib/store';
import { resolveSectionDesign } from '@/lib/storefront-theme';
import { BrandLogo, useDynamicFavicon } from './BrandLogo';
import { SafeImage } from './SafeImage';
import { ShopMegaMenuPanel } from './storefront/ShopMegaMenuPanel';
import type { CurrencyCode } from '@/lib/types';

function ReferralCaptureListener() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { captureReferralCode } = useApp();
  const refCode = searchParams.get('ref');

  useEffect(() => {
    if (refCode) {
      captureReferralCode(refCode, pathname);
    }
  }, [refCode, pathname, captureReferralCode]);

  return null;
}

export function StorefrontShell({
  children,
  fullWidth = false,
}: {
  children: React.ReactNode;
  fullWidth?: boolean;
}) {
  const containerClass = fullWidth
    ? 'w-full px-4 sm:px-6 lg:px-8'
    : 'max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12';
  const pathname = usePathname();
  const {
    state,
    currentUser,
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    currency,
    setCurrency,
    attribution,
  } = useApp();

  const [mobileMenuPath, setMobileMenuPath] = useState<string | null>(null);
  const [mobileShopOpen, setMobileShopOpen] = useState(false);
  const [megaMenuPath, setMegaMenuPath] = useState<string | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  useDynamicFavicon();
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedByHoverAtRef = useRef<number>(0);

  const mobileMenuOpen = mobileMenuPath === pathname;
  const megaMenuOpen = megaMenuPath === pathname;

  const setMobileMenuOpen = (open: boolean | ((prev: boolean) => boolean)) => {
    setMobileMenuPath((prev) => {
      const current = prev === pathname;
      const next = typeof open === 'function' ? open(current) : open;
      return next ? pathname : null;
    });
  };

  const setMegaMenuOpen = (open: boolean | ((prev: boolean) => boolean)) => {
    setMegaMenuPath((prev) => {
      const current = prev === pathname;
      const next = typeof open === 'function' ? open(current) : open;
      return next ? pathname : null;
    });
  };

  const storefrontDesign = useMemo(
    () => resolveSectionDesign(null, state.settings.storefrontTheme),
    [state.settings.storefrontTheme]
  );

  const megaMenuConfig = useMemo(
    () => mergeShopMegaMenuConfig(state.settings.shopMegaMenu),
    [state.settings.shopMegaMenu]
  );

  const megaMenuCategories = useMemo(
    () => resolveMegaMenuCategories(state.categories, state.products, megaMenuConfig),
    [state.categories, state.products, megaMenuConfig]
  );

  const activeMobilePromos = useMemo(
    () =>
      megaMenuConfig.showPromoCards
        ? megaMenuConfig.promoCards.filter((c) => c.active).slice(0, 2)
        : [],
    [megaMenuConfig]
  );

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const closeMegaMenuNow = () => {
    clearCloseTimer();
    openedByHoverAtRef.current = 0;
    setMegaMenuPath(null);
  };

  const openMegaMenu = () => {
    if (!megaMenuConfig.enabled) return;
    clearCloseTimer();
    if (!megaMenuOpen) {
      openedByHoverAtRef.current = Date.now();
    }
    setMegaMenuPath(pathname);
  };

  const scheduleCloseMegaMenu = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      openedByHoverAtRef.current = 0;
      setMegaMenuPath(null);
    }, 150);
  };

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  // Escape & outside click dismissal for desktop mega menu
  useEffect(() => {
    if (!megaMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        openedByHoverAtRef.current = 0;
        setMegaMenuPath(null);
      }
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        openedByHoverAtRef.current = 0;
        setMegaMenuPath(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [megaMenuOpen]);

  const isAdminUser = Boolean(currentUser && currentUser.role !== 'customer');

  const totalItems = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartLines = cart
    .map((ci) => {
      const product = state.products.find((p) => p.id === ci.productId);
      if (!product) return null;
      const variation = ci.variationId
        ? product.variations?.find((v) => v.id === ci.variationId)
        : undefined;
      const unitPrice = variation
        ? getEffectiveVariationPrice(variation)
        : getEffectiveProductPrice(product);
      const variationLabel =
        ci.variationLabel || (variation ? formatVariationLabel(variation.attributes) : undefined);
      return {
        ...ci,
        lineKey: `${ci.productId}::${ci.variationId ?? 'simple'}`,
        product,
        variation,
        variationLabel,
        displayImage: variation?.image || product.featuredImage,
        unitPrice,
        lineTotal: unitPrice * ci.quantity,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const cartSubtotal = cartLines.reduce((sum, l) => sum + l.lineTotal, 0);
  const cartCount = cartLines.reduce((sum, l) => sum + l.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-slate-900">
      <Suspense fallback={null}>
        <ReferralCaptureListener />
      </Suspense>

      {/* Strict 3-Zone Top Bar Contract with Interactive Shop Mega Menu */}
      <header
        ref={headerRef}
        onMouseLeave={scheduleCloseMegaMenu}
        className="sticky top-0 z-40 bg-[#FAFAFA]/95 backdrop-blur border-b border-slate-200"
      >
        <div className={`${containerClass} h-16 flex items-center justify-between gap-6 lg:gap-8`}>
          {/* Zone 1: Brand Logo */}
          <Link
            href="/"
            className="inline-flex items-center whitespace-nowrap shrink-0"
          >
            <BrandLogo maxHeight={44} />
          </Link>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <Link
              href="/"
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                pathname === '/'
                  ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600'
                  : ''
              }`}
            >
              Home
            </Link>

            {/* Shop Link + Mega Menu Trigger */}
            <div
              className="relative flex items-center"
              onMouseEnter={openMegaMenu}
            >
              <Link
                href="/shop"
                onClick={closeMegaMenuNow}
                className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                  pathname.startsWith('/shop') || pathname.startsWith('/categories')
                    ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600'
                    : ''
                }`}
              >
                Shop
              </Link>
              {megaMenuConfig.enabled && (
                <button
                  type="button"
                  data-testid="shop-mega-menu-trigger"
                  onClick={() => {
                    clearCloseTimer();
                    if (
                      openedByHoverAtRef.current > 0 &&
                      Date.now() - openedByHoverAtRef.current < 400
                    ) {
                      openedByHoverAtRef.current = 0;
                      setMegaMenuPath(pathname);
                      return;
                    }
                    openedByHoverAtRef.current = 0;
                    setMegaMenuOpen((v) => !v);
                  }}
                  aria-expanded={megaMenuOpen}
                  aria-haspopup="true"
                  aria-label="Open Shop categories menu"
                  className="ml-1 p-1 text-slate-500 hover:text-slate-900 rounded transition-colors cursor-pointer"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      megaMenuOpen ? 'rotate-180 text-emerald-700' : ''
                    }`}
                  />
                </button>
              )}
            </div>

            <Link
              href="/about"
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                pathname === '/about'
                  ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600'
                  : ''
              }`}
            >
              About
            </Link>

            <Link
              href="/contact"
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                pathname === '/contact'
                  ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600'
                  : ''
              }`}
            >
              Contact
            </Link>

            {currentUser ? (
              <div className="flex items-center gap-5">
                <Link
                  href="/account"
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    pathname.startsWith('/account')
                      ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600'
                      : ''
                  }`}
                >
                  Account
                </Link>
                {isAdminUser && (
                  <Link
                    href="/admin"
                    className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                      pathname.startsWith('/admin')
                        ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600'
                        : ''
                    }`}
                  >
                    Admin
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
                <Link
                  href="/login"
                  className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                    pathname === '/login'
                      ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600'
                      : ''
                  }`}
                >
                  Login
                </Link>
                <span aria-hidden="true" className="text-slate-300 select-none">
                  /
                </span>
                <Link
                  href="/register"
                  style={pathname === '/register' ? undefined : { color: storefrontDesign.primaryColor }}
                  className={`font-semibold hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 ${
                    pathname === '/register'
                      ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600'
                      : ''
                  }`}
                >
                  Sign Up
                </Link>
              </div>
            )}
          </nav>

          {/* Zone 3: Primary Bag CTA + Mobile Menu Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping bag (${totalItems} items)`}
              style={{
                backgroundColor: storefrontDesign.primaryColor,
                color: storefrontDesign.primaryTextColor,
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg hover:brightness-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">Bag ({totalItems})</span>
            </button>
            <button
              type="button"
              data-testid="mobile-menu-toggle"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle mobile navigation"
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-slate-700 hover:text-slate-900 rounded-lg border border-slate-200 bg-white cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Desktop Full-Width Shop Mega Menu Dropdown */}
        {megaMenuConfig.enabled && megaMenuOpen && (
          <div
            onMouseEnter={openMegaMenu}
            onMouseLeave={scheduleCloseMegaMenu}
            className="hidden lg:block absolute inset-x-0 top-full z-40"
          >
            <ShopMegaMenuPanel
              config={megaMenuConfig}
              categories={megaMenuCategories}
              primaryColor={storefrontDesign.primaryColor}
              onNavigate={closeMegaMenuNow}
            />
          </div>
        )}

        {/* Responsive Mobile Navigation Drawer (with Expandable Shop Mega Menu) */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            data-testid="mobile-nav-drawer"
            className="lg:hidden border-t border-slate-200 bg-white max-h-[calc(100dvh-4rem)] overflow-y-auto shadow-lg"
          >
            <div className="px-5 py-4 space-y-1">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between min-h-11 px-2 rounded-lg text-sm font-medium ${
                  pathname === '/' ? 'bg-emerald-50 text-emerald-900 font-semibold' : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                Home
              </Link>

              {/* Expandable Shop Mega Menu Accordion */}
              <div>
                <div className="flex items-center justify-between min-h-11 rounded-lg hover:bg-slate-50">
                  <Link
                    href="/shop"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex-1 py-2.5 px-2 text-sm font-medium ${
                      pathname.startsWith('/shop') ? 'text-emerald-800 font-semibold' : 'text-slate-800'
                    }`}
                  >
                    Shop
                  </Link>
                  {megaMenuConfig.enabled && (
                    <button
                      type="button"
                      data-testid="mobile-shop-accordion-toggle"
                      onClick={() => setMobileShopOpen((v) => !v)}
                      aria-expanded={mobileShopOpen}
                      aria-label="Toggle Shop categories"
                      className="inline-flex items-center justify-center w-11 h-11 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-150 ${
                          mobileShopOpen ? 'rotate-180 text-emerald-700' : ''
                        }`}
                      />
                    </button>
                  )}
                </div>

                {megaMenuConfig.enabled && mobileShopOpen && (
                  <div
                    data-testid="mobile-shop-mega-content"
                    className="mt-1 mb-3 pl-2 pr-1 space-y-4 border-t border-slate-100 pt-3"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-500">{megaMenuConfig.heading}</span>
                      <Link
                        href="/shop"
                        onClick={() => setMobileMenuOpen(false)}
                        style={{ color: storefrontDesign.primaryColor }}
                        className="inline-flex items-center gap-1"
                      >
                        {megaMenuConfig.viewAllLabel}
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {megaMenuCategories.map(({ category, subcategories, productCount, thumbnail }) => (
                        <div
                          key={category.id}
                          className="flex items-start gap-3 p-2 rounded-lg bg-slate-50/80 border border-slate-100"
                        >
                          {megaMenuConfig.showCategoryThumbnails && (
                            <Link
                              href={`/shop?category=${encodeURIComponent(category.slug)}`}
                              onClick={() => setMobileMenuOpen(false)}
                              className="w-11 h-11 rounded-md overflow-hidden bg-slate-200 shrink-0 block"
                            >
                              {thumbnail ? (
                                <SafeImage
                                  src={thumbnail}
                                  alt={category.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[10px] font-semibold text-slate-500">
                                  {category.name.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                            </Link>
                          )}
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/shop?category=${encodeURIComponent(category.slug)}`}
                              onClick={() => setMobileMenuOpen(false)}
                              className="flex items-baseline justify-between gap-2 text-xs font-semibold text-slate-900"
                            >
                              <span className="truncate">{category.name}</span>
                              {megaMenuConfig.showProductCounts && (
                                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                                  {productCount}
                                </span>
                              )}
                            </Link>
                            {megaMenuConfig.showSubcategories && subcategories.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
                                {subcategories.map((sub) => (
                                  <Link
                                    key={sub.id}
                                    href={`/shop?category=${encodeURIComponent(sub.slug)}`}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className="hover:text-slate-900"
                                  >
                                    {sub.name}
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {activeMobilePromos.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {activeMobilePromos.map((card) => (
                          <Link
                            key={card.id}
                            href={card.href}
                            onClick={() => setMobileMenuOpen(false)}
                            className="relative block rounded-xl overflow-hidden bg-slate-900 h-28"
                          >
                            <SafeImage
                              src={card.image}
                              alt={card.title}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
                            <div className="absolute inset-x-0 bottom-0 p-3">
                              <p className="text-xs font-semibold text-white truncate">
                                {card.title}
                              </p>
                              {card.subtitle && (
                                <p className="text-[11px] text-slate-200 truncate">
                                  {card.subtitle}
                                </p>
                              )}
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <Link
                href="/about"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between min-h-11 px-2 rounded-lg text-sm font-medium ${
                  pathname === '/about' ? 'bg-emerald-50 text-emerald-900 font-semibold' : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                About
              </Link>

              <Link
                href="/contact"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between min-h-11 px-2 rounded-lg text-sm font-medium ${
                  pathname === '/contact' ? 'bg-emerald-50 text-emerald-900 font-semibold' : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                Contact
              </Link>

              {/* Auth Actions */}
              <div className="pt-3 mt-2 border-t border-slate-100">
                {currentUser ? (
                  <div className="space-y-1.5">
                    <Link
                      href="/account"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-between min-h-11 px-3 rounded-lg bg-slate-50 text-sm font-semibold text-slate-900"
                    >
                      <span>Account ({currentUser.name})</span>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </Link>
                    {isAdminUser && (
                      <Link
                        href="/admin"
                        onClick={() => setMobileMenuOpen(false)}
                        style={{ color: storefrontDesign.primaryColor }}
                        className="flex items-center justify-between min-h-11 px-3 rounded-lg text-sm font-semibold hover:bg-emerald-50/60"
                      >
                        <span>Admin Dashboard</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      style={{
                        borderColor: storefrontDesign.primaryColor,
                        color: storefrontDesign.primaryColor,
                      }}
                      className="inline-flex items-center justify-center min-h-11 px-4 text-sm font-semibold rounded-lg border bg-white"
                    >
                      Login
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      style={{
                        backgroundColor: storefrontDesign.primaryColor,
                        color: storefrontDesign.primaryTextColor,
                      }}
                      className="inline-flex items-center justify-center min-h-11 px-4 text-sm font-semibold rounded-lg"
                    >
                      Sign Up
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Editorial Footer */}
      <footer className="bg-white border-t border-slate-200 mt-20">
        <div className={`${containerClass} py-14`}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
            <div className="md:col-span-2">
              <Link href="/" className="inline-flex items-center">
                <BrandLogo maxHeight={44} textClassName="font-display text-lg font-semibold text-slate-900" />
              </Link>
              <p className="mt-3 text-sm text-slate-600 max-w-md leading-relaxed">
                {state.settings.tagline}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span>Cash on Delivery</span>
                <span aria-hidden="true">·</span>
                <span>Bank Wire</span>
                <span aria-hidden="true">·</span>
                <span>YouCan Pay</span>
                <span aria-hidden="true">·</span>
                <span>PayPal</span>
              </div>
              {attribution && (
                <p className="mt-4 text-xs text-emerald-700 font-mono">
                  Partner referral active: {attribution.code}
                </p>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">Explore</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
                <li>
                  <Link href="/shop" className="hover:text-slate-900">
                    All Products
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-slate-900">
                    Craft & Provenance
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-slate-900">
                    Contact Studio
                  </Link>
                </li>
                <li>
                  <Link href="/account/affiliate" className="hover:text-slate-900">
                    Affiliate & Partner Program
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">Display Currency</h3>
              <div className="mt-4 inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(['MAD', 'EUR', 'USD'] as CurrencyCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                      currency === code
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <p className="mt-5 text-xs text-slate-500 leading-relaxed">
                {state.settings.address}
                <br />
                {state.settings.supportEmail}
              </p>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>© 2026 {state.settings.storeName}. All rights reserved.</p>
            <div className="flex items-center gap-5">
              <Link href="/account" className="hover:text-slate-900">
                Customer Portal
              </Link>
              <Link href="/admin" className="hover:text-slate-900">
                Admin Back Office
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Slide-Over Cart Drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag"
        >
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={() => setCartOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-slate-200">
            <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Shopping Bag ({totalItems})
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close shopping bag"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {cartLines.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="w-10 h-10 text-slate-300 mb-3 stroke-[1.5]" />
                  <p className="text-sm font-medium text-slate-900">Your shopping bag is empty</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    Explore handcrafted lighting, mineral ceramics, and Souss Valley apothecary.
                  </p>
                  <Link
                    href="/shop"
                    onClick={() => setCartOpen(false)}
                    style={{
                      backgroundColor: storefrontDesign.primaryColor,
                      color: storefrontDesign.primaryTextColor,
                    }}
                    className="mt-5 px-4 py-2 text-sm font-semibold rounded-md hover:brightness-95 transition-all"
                  >
                    Browse Collection
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {cartLines.map((line) => (
                    <li key={line.lineKey} className="py-4 flex gap-4">
                      <div className="w-20 h-20 rounded-md overflow-hidden bg-slate-100 shrink-0">
                        <SafeImage
                          src={line.displayImage}
                          alt={line.product.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              href={`/product/${line.product.slug}`}
                              onClick={() => setCartOpen(false)}
                              className="block text-sm font-semibold text-slate-900 hover:text-emerald-700 truncate"
                            >
                              {line.product.title}
                            </Link>
                            {line.variationLabel && (
                              <p className="text-xs text-emerald-700 mt-0.5 truncate">
                                {line.variationLabel}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(line.productId, line.variationId)}
                            aria-label={`Remove ${line.product.title}`}
                            className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          {formatMoney(line.unitPrice, currency)} each
                        </p>
                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center border border-slate-200 rounded-md">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(line.productId, line.quantity - 1, line.variationId)
                              }
                              aria-label={`Decrease quantity of ${line.product.title}`}
                              className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-3 text-xs font-mono tabular-nums text-slate-900">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(line.productId, line.quantity + 1, line.variationId)
                              }
                              aria-label={`Increase quantity of ${line.product.title}`}
                              className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                            {formatMoney(line.lineTotal, currency)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cartLines.length > 0 && (
              <div className="border-t border-slate-200 px-6 py-5 bg-slate-50">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-semibold font-mono tabular-nums text-slate-900">
                    {formatMoney(cartSubtotal, currency)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  {state.settings.freeShippingByQtyEnabled && state.settings.freeShippingMinQty > 0
                    ? cartCount > state.settings.freeShippingMinQty
                      ? `Qualifies for free shipping (over ${state.settings.freeShippingMinQty} items)!`
                      : `Add ${state.settings.freeShippingMinQty + 1 - cartCount} more ${state.settings.freeShippingMinQty + 1 - cartCount === 1 ? 'item' : 'items'} (over ${state.settings.freeShippingMinQty}) for free shipping.`
                    : state.settings.freeShippingThreshold > 0
                      ? cartSubtotal >= state.settings.freeShippingThreshold
                        ? 'Qualifies for complimentary delivery across Morocco.'
                        : `Add ${formatMoney(state.settings.freeShippingThreshold - cartSubtotal, currency)} more for complimentary delivery.`
                      : state.settings.flatShippingFee === 0
                        ? 'Complimentary delivery on all orders.'
                        : `Standard shipping: ${formatMoney(state.settings.flatShippingFee, currency)}.`}
                </p>
                <Link
                  href="/checkout"
                  onClick={() => setCartOpen(false)}
                  style={{
                    backgroundColor: storefrontDesign.primaryColor,
                    color: storefrontDesign.primaryTextColor,
                  }}
                  className="mt-4 w-full inline-flex items-center justify-center px-5 py-3 text-sm font-semibold rounded-md hover:brightness-95 transition-all"
                >
                  Proceed to Checkout
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
