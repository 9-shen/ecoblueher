'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch } from './api-client';
import { logoutWithApi, type BackendUser } from './auth-api';
import {
  calculateOrderCashback,
  countCustomerQualifyingOrders,
  shouldCreditCashbackImmediately,
} from './cashback';
import {
  calculateOrderCommissions,
  calculateOrderTotals,
  formatMoney,
  getEffectiveProductPrice,
  getMaxConfiguredMlmDepth,
  resolveSponsorChain,
  reverseOrderCommissions,
  roundMoney,
} from './commission-engine';
import {
  createFallbackSnapshot,
  isExchangeRatesStale,
  sanitizeExchangeRates,
  setActiveExchangeRates,
  SUPPORTED_CURRENCIES,
  type ExchangeRatesSnapshot,
} from './exchange-rates';
import {
  deleteCustomerSafely,
  saveCustomerRecord,
  toggleCustomerStatusRecord,
  type SaveCustomerInput,
} from './admin-customer';
import {
  buildAdminAssignedOrder,
  type CreateAdminOrderInput,
} from './admin-order';
import {
  applyAdminOrderEdit,
  type UpdateAdminOrderInput,
} from './admin-order-edit';
import { sanitizeCategorySeo } from './category-seo';
import {
  DEFAULT_CATEGORY_ID,
  deleteCategoryWithFallback,
  ensureDefaultCategory,
  ensureProductCategories,
} from './product-media';
import {
  formatVariationLabel,
  getEffectiveVariationPrice,
  getProductType,
  normalizeProductSummaryFields,
} from './product-variants';
import {
  DEFAULT_WHOLESALE_MIN_ORDER_QTY,
  getWholesaleUnitPrice,
  validateWholesaleOrder,
} from './wholesale-pricing';
import {
  calculateWalletCheckoutApplication,
  computeSequentialOrderWalletBalances,
} from './wallet-payment';
import {
  buildSeedCommissions,
  SEED_AFFILIATE_LINKS,
  SEED_CATEGORIES,
  SEED_CONTACT_MESSAGES,
  SEED_COUPONS,
  SEED_HOMEPAGE_BLOCKS,
  SEED_MLM_LEVELS,
  SEED_ORDERS,
  SEED_PAGES,
  SEED_PAYMENT_GATEWAYS,
  SEED_PAYOUT_REQUESTS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
  SEED_SLIDES,
  SEED_USERS,
  SEED_WALLET_TRANSACTIONS,
} from './seed';
import {
  applyPayoutStatusTransition,
  formatPayoutMethodLabel,
  formatPayoutStatusLabel,
  isDeclinedPayoutStatus,
  validatePayoutPreference,
} from './payout-preferences';
import {
  applyProgramBalanceDelta,
  calculateCustomerPayoutBalances,
  deductCombinedWalletForOrder,
  hydrateUserProgramBalances,
  refundCombinedWalletForOrder,
  validateProgramPayoutRequest,
} from './payout-balances';
import { mergeShopMegaMenuConfig } from './mega-menu';
import { mergeStorefrontTheme } from './storefront-theme';
import type {
  AffiliateAttribution,
  AffiliateLink,
  AffiliateStatus,
  CartItem,
  Category,
  CmsPage,
  CommissionRecord,
  ContactMessage,
  Coupon,
  CurrencyCode,
  HeroSlide,
  HomepageBlock,
  MlmLevel,
  Order,
  OrderStatus,
  PaymentGatewayConfig,
  PaymentMethod,
  PayoutMethod,
  PayoutPreference,
  PayoutRequest,
  PayoutSource,
  PayoutStatus,
  Product,
  ShopMegaMenuConfig,
  StorefrontThemeConfig,
  StoreSettings,
  User,
  WalletTransaction,
} from './types';

const STORAGE_KEY_STATE = 'daratlas_state_v1';
const STORAGE_KEY_PAYOUT_SEED_V2 = 'daratlas_payout_demo_seeded_v2';
const STORAGE_KEY_AFFILIATE_LINKS_SEED_V2 = 'daratlas_affiliate_links_demo_seeded_v2';
const STORAGE_KEY_SESSION = 'daratlas_session_user_id_v1';
const STORAGE_KEY_CART = 'daratlas_cart_v1';
const STORAGE_KEY_WHOLESALE_CART = 'daratlas_wholesale_cart_v1';
const STORAGE_KEY_AFFILIATE = 'daratlas_aff_ref_v1';
const STORAGE_KEY_THEME = 'daratlas_theme_v1';
const STORAGE_KEY_CURRENCY = 'daratlas_active_currency_v1';
const STORAGE_KEY_EXCHANGE_RATES = 'daratlas_exchange_rates_v1';
const STORAGE_KEY_BRAND_ECOBLUEHER_V1 = 'daratlas_brand_ecoblueher_v1';
const STORAGE_KEY_CATEGORIES_ECOBLUEHER_V1 = 'daratlas_categories_ecoblueher_v1';
const STORAGE_KEY_HOMEPAGE_SECTIONS_V2 = 'daratlas_homepage_sections_v2';
const STORAGE_KEY_CATEGORY_IMAGES_V1 = 'daratlas_category_images_v1';
const STORAGE_KEY_VARIABLE_PRODUCTS_SEED_V1 = 'daratlas_variable_products_seed_v1';
const STORAGE_KEY_VARIABLE_PRODUCTS_SEED_V2 = 'daratlas_variable_products_seed_v2';
const STORAGE_KEY_WHOLESALE_PRICING_V1 = 'daratlas_wholesale_pricing_seed_v1';
const STORAGE_KEY_CATEGORY_PRODUCTS_SEED_V1 = 'daratlas_category_products_seed_v1';
const STORAGE_KEY_REMOVE_CRAFT_STORY_V1 = 'daratlas_remove_craft_story_v1';
const STORAGE_KEY_SHIPPING_NO_TVA_V1 = 'daratlas_shipping_no_tva_v1';
const STORAGE_KEY_STOREFRONT_GREEN_THEME_V1 = 'daratlas_storefront_green_theme_v1';

interface PersistedState {
  users: User[];
  categories: Category[];
  products: Product[];
  coupons: Coupon[];
  orders: Order[];
  commissions: CommissionRecord[];
  affiliateLinks: AffiliateLink[];
  mlmLevels: MlmLevel[];
  walletTransactions: WalletTransaction[];
  payoutRequests: PayoutRequest[];
  slides: HeroSlide[];
  homepageBlocks: HomepageBlock[];
  pages: CmsPage[];
  contactMessages: ContactMessage[];
  paymentGateways: PaymentGatewayConfig[];
  settings: StoreSettings;
}

function getInitialPersistedState(): PersistedState {
  return {
    users: [],
    categories: [],
    products: [],
    coupons: [],
    orders: [],
    commissions: [],
    affiliateLinks: [],
    mlmLevels: [],
    walletTransactions: [],
    payoutRequests: [],
    slides: [],
    homepageBlocks: [],
    pages: [],
    contactMessages: [],
    paymentGateways: [],
    settings: SEED_SETTINGS,
  };
}

export interface PlaceOrderInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  city: string;
  country: string;
  line1: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  useWalletBalance?: boolean;
  couponCode?: string;
}

interface AppContextValue {
  hydrated: boolean;
  state: PersistedState;
  currentUser: User | null;
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  wholesaleCart: CartItem[];
  attribution: AffiliateAttribution | null;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  exchangeRates: ExchangeRatesSnapshot;
  exchangeRatesLoading: boolean;
  refreshExchangeRates: (force?: boolean) => Promise<void>;
  darkMode: boolean;
  toggleDarkMode: () => void;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  // Auth
  login: (email: string, password: string) => { ok: boolean; error?: string; user?: User };
  loginAsDemoUser: (userId: string) => User | null;
  syncAuthenticatedUser: (backendUser: BackendUser) => User;
  register: (params: {
    name: string;
    email: string;
    password: string;
    phone: string;
    referralCode?: string;
  }) => { ok: boolean; error?: string; user?: User };
  logout: () => void;
  updateProfile: (updates: Partial<Pick<User, 'name' | 'phone' | 'addresses'>>) => void;
  // Cart
  addToCart: (productId: string, qty?: number, variationId?: string) => void;
  updateCartQty: (productId: string, qty: number, variationId?: string) => void;
  removeFromCart: (productId: string, variationId?: string) => void;
  clearCart: () => void;
  // Wholesale Cart & Checkout
  addToWholesaleCart: (productId: string, qty?: number, variationId?: string) => void;
  updateWholesaleCartQty: (productId: string, qty: number, variationId?: string) => void;
  removeFromWholesaleCart: (productId: string, variationId?: string) => void;
  clearWholesaleCart: () => void;
  placeWholesaleOrder: (input: PlaceOrderInput) => { ok: boolean; order?: Order; error?: string };
  // Attribution
  captureReferralCode: (code: string, landingPath: string) => void;
  // Checkout & Orders
  placeOrder: (input: PlaceOrderInput) => { ok: boolean; order?: Order; error?: string };
  createAdminOrder: (input: CreateAdminOrderInput) => { ok: boolean; order?: Order; error?: string };
  updateAdminOrder: (
    orderId: string,
    input: UpdateAdminOrderInput
  ) => { ok: boolean; order?: Order; error?: string };
  updateOrderStatus: (orderId: string, status: OrderStatus, note?: string) => void;
  addOrderNote: (orderId: string, text: string) => void;
  // Catalog CRUD
  saveProduct: (product: Omit<Product, 'id' | 'createdAt'> & { id?: string }) => Product;
  importProducts: (
    productsToUpsert: Product[],
    summary?: { createdCount: number; updatedCount: number; variationsAttached?: number }
  ) => { created: number; updated: number };
  deleteProduct: (productId: string) => void;
  duplicateProduct: (productId: string) => void;
  saveCategory: (category: Omit<Category, 'id'> & { id?: string }) => void;
  deleteCategory: (categoryId: string, reassignToId?: string) => void;
  // Customers CRUD
  saveCustomer: (input: SaveCustomerInput) => { ok: boolean; user?: User; error?: string };
  toggleCustomerStatus: (userId: string) => { ok: boolean; error?: string };
  deleteCustomer: (userId: string) => { ok: boolean; error?: string };
  // Affiliate
  joinAffiliateProgram: () => void;
  updateAffiliateStatus: (userId: string, status: AffiliateStatus, overrideRate?: number) => void;
  createAffiliateLink: (params: {
    targetType: 'home' | 'category' | 'product';
    targetId?: string;
  }) => AffiliateLink | null;
  simulateAffiliateClick: (linkId: string) => void;
  // MLM
  saveMlmLevels: (levels: MlmLevel[]) => void;
  // Payouts
  requestPayout: (params: {
    amount: number;
    method: PayoutMethod;
    accountDetails: string;
    source?: PayoutSource;
  }) => {
    ok: boolean;
    error?: string;
  };
  updatePayoutStatus: (payoutId: string, status: PayoutStatus) => void;
  updatePayoutPreference: (
    userId: string,
    preference: PayoutPreference
  ) => { ok: boolean; error?: string };
  // CMS & Settings
  saveSlides: (slides: HeroSlide[]) => void;
  saveHomepageBlocks: (blocks: HomepageBlock[]) => void;
  saveStorefrontTheme: (theme: StorefrontThemeConfig) => void;
  saveShopMegaMenu: (config: ShopMegaMenuConfig) => void;
  savePage: (page: CmsPage) => void;
  submitContactMessage: (msg: Omit<ContactMessage, 'id' | 'status' | 'createdAt'>) => void;
  markContactMessageStatus: (id: string, status: ContactMessage['status']) => void;
  updatePaymentGateway: (gateway: PaymentGatewayConfig) => void;
  updateSettings: (updates: Partial<StoreSettings>) => void;
  resetPrototypeData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<PersistedState>(getInitialPersistedState);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [wholesaleCart, setWholesaleCart] = useState<CartItem[]>([]);
  const [attribution, setAttribution] = useState<AffiliateAttribution | null>(null);
  const [currency, setCurrencyState] = useState<CurrencyCode>('MAD');
  const [exchangeRates, setExchangeRates] = useState<ExchangeRatesSnapshot>(() =>
    createFallbackSnapshot('2026-12-03T00:00:00.000Z')
  );
  const [exchangeRatesLoading, setExchangeRatesLoading] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Hydrate 100% from real PostgreSQL via NestJS /api/v1/bootstrap
  const refreshFromDatabase = useCallback(async () => {
    try {
      const data = await apiFetch<{
        currentUserId: string | null;
        state: Partial<PersistedState>;
      }>('/api/v1/bootstrap', { cache: 'no-store' });

      if (data?.state) {
        const defaults = getInitialPersistedState();
        const nextSettings: StoreSettings = {
          ...defaults.settings,
          ...(data.state.settings ?? {}),
          storefrontTheme: mergeStorefrontTheme(data.state.settings?.storefrontTheme),
          shopMegaMenu: mergeShopMegaMenuConfig(data.state.settings?.shopMegaMenu),
        };
        setState({
          ...defaults,
          ...data.state,
          settings: nextSettings,
        });
        setSessionUserId(data.currentUserId ?? null);
      }
    } catch {
      // Backend temporarily unreachable
    }
  }, []);

  useEffect(() => {
    let active = true;
    try {
      localStorage.removeItem(STORAGE_KEY_STATE);
      localStorage.removeItem(STORAGE_KEY_SESSION);

      const savedCurrency = localStorage.getItem(STORAGE_KEY_CURRENCY);
      if (savedCurrency && (SUPPORTED_CURRENCIES as readonly string[]).includes(savedCurrency)) {
        setCurrencyState(savedCurrency as CurrencyCode);
      }
      const savedCart = localStorage.getItem(STORAGE_KEY_CART);
      if (savedCart) setCart(JSON.parse(savedCart) as CartItem[]);
      const savedWholesaleCart = localStorage.getItem(STORAGE_KEY_WHOLESALE_CART);
      if (savedWholesaleCart) setWholesaleCart(JSON.parse(savedWholesaleCart) as CartItem[]);
      const savedAff = localStorage.getItem(STORAGE_KEY_AFFILIATE);
      if (savedAff) {
        const parsedAff = JSON.parse(savedAff) as AffiliateAttribution;
        if (parsedAff.expiresAt > Date.now()) setAttribution(parsedAff);
        else localStorage.removeItem(STORAGE_KEY_AFFILIATE);
      }
      const savedTheme = localStorage.getItem(STORAGE_KEY_THEME);
      if (savedTheme === 'dark') {
        setDarkMode(true);
        document.documentElement.classList.add('dark');
      }
    } catch {
      // Ignore storage errors
    }

    refreshFromDatabase().finally(() => {
      if (active) setHydrated(true);
    });
    return () => { active = false; };
  }, [refreshFromDatabase]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_CART, JSON.stringify(cart));
    } catch {
      // Ignore
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_WHOLESALE_CART, JSON.stringify(wholesaleCart));
    } catch {
      // Ignore
    }
  }, [wholesaleCart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (sessionUserId) {
        localStorage.setItem(STORAGE_KEY_SESSION, sessionUserId);
      } else {
        localStorage.removeItem(STORAGE_KEY_SESSION);
      }
    } catch {
      // Ignore
    }
  }, [sessionUserId, hydrated]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === sessionUserId) ?? null,
    [state.users, sessionUserId]
  );

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
        localStorage.setItem(STORAGE_KEY_THEME, 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem(STORAGE_KEY_THEME, 'light');
      }
      return next;
    });
  }, []);

  const setCurrency = useCallback((c: CurrencyCode) => {
    setCurrencyState(c);
    try {
      localStorage.setItem(STORAGE_KEY_CURRENCY, c);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const refreshExchangeRates = useCallback(
    async (force = true) => {
      setExchangeRatesLoading(true);
      try {
        const res = await fetch(`/api/exchange-rates${force ? '?refresh=1' : ''}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('Failed to fetch exchange rates');
        const data = (await res.json()) as Partial<ExchangeRatesSnapshot>;
        const cleanRates = sanitizeExchangeRates(data.rates);
        const snapshot: ExchangeRatesSnapshot = {
          base: 'MAD',
          rates: cleanRates,
          provider: data.provider || 'ExchangeRate-API (Free Open Access)',
          fetchedAt: data.fetchedAt || new Date().toISOString(),
          source: data.source === 'live' ? 'live' : 'fallback',
        };
        setActiveExchangeRates(cleanRates);
        setExchangeRates(snapshot);
        try {
          localStorage.setItem(STORAGE_KEY_EXCHANGE_RATES, JSON.stringify(snapshot));
        } catch {
          // Ignore storage errors
        }
        if (force) {
          showToast(
            snapshot.source === 'live'
              ? `Live rates synced: 1 MAD = €${cleanRates.EUR.toFixed(4)} / $${cleanRates.USD.toFixed(4)}`
              : 'Live rate API unreachable — using reference rates',
            snapshot.source === 'live' ? 'success' : 'info'
          );
        }
      } catch {
        if (force) {
          showToast('Could not reach live exchange rate API — using reference rates', 'info');
        }
      } finally {
        setExchangeRatesLoading(false);
      }
    },
    [showToast]
  );

  const hasAutoSyncedRatesRef = useRef(false);

  // Auto-fetch live exchange rates once after hydration if cache is missing, fallback, or stale
  useEffect(() => {
    if (!hydrated || hasAutoSyncedRatesRef.current) return;
    hasAutoSyncedRatesRef.current = true;
    const needsSync =
      exchangeRates.source !== 'live' || isExchangeRatesStale(exchangeRates.fetchedAt);
    if (!needsSync) return;

    let active = true;
    fetch('/api/exchange-rates', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<ExchangeRatesSnapshot> | null) => {
        if (!active || !data || !data.rates) return;
        const cleanRates = sanitizeExchangeRates(data.rates);
        const snapshot: ExchangeRatesSnapshot = {
          base: 'MAD',
          rates: cleanRates,
          provider: data.provider || 'ExchangeRate-API (Free Open Access)',
          fetchedAt: data.fetchedAt || new Date().toISOString(),
          source: data.source === 'live' ? 'live' : 'fallback',
        };
        setActiveExchangeRates(cleanRates);
        setExchangeRates(snapshot);
        try {
          localStorage.setItem(STORAGE_KEY_EXCHANGE_RATES, JSON.stringify(snapshot));
        } catch {
          // Ignore storage errors
        }
      })
      .catch(() => {
        // Keep cached or reference fallback rates silently
      });

    return () => {
      active = false;
    };
  }, [hydrated, exchangeRates.source, exchangeRates.fetchedAt]);

  // Capture ?ref=CODE attribution
  const captureReferralCode = useCallback(
    (code: string, landingPath: string) => {
      if (!code || !state.settings.affiliateEnabled) return;
      const cleanCode = code.trim().toUpperCase();
      const affiliate = state.users.find(
        (u) => u.referralCode.toUpperCase() === cleanCode && u.affiliateStatus === 'approved'
      );
      if (!affiliate) return;

      setAttribution((prev) => {
        const now = Date.now();
        // Avoid redundant state updates if same code and path already active
        if (
          prev &&
          prev.code === affiliate.referralCode &&
          prev.landingPath === landingPath &&
          prev.expiresAt > now
        ) {
          return prev;
        }
        // First-click check
        if (
          state.settings.affiliateAttributionModel === 'first_click' &&
          prev &&
          prev.expiresAt > now
        ) {
          return prev;
        }

        const durationMs = Math.max(1, state.settings.affiliateCookieDays) * 24 * 60 * 60 * 1000;
        const nextAttr: AffiliateAttribution = {
          code: affiliate.referralCode,
          affiliateId: affiliate.id,
          setAt: now,
          expiresAt: now + durationMs,
          landingPath,
        };
        try {
          localStorage.setItem(STORAGE_KEY_AFFILIATE, JSON.stringify(nextAttr));
        } catch {
          // Ignore
        }
        return nextAttr;
      });
    },
    [
      state.settings.affiliateEnabled,
      state.settings.affiliateAttributionModel,
      state.settings.affiliateCookieDays,
      state.users,
    ]
  );

  const login = useCallback(
    (email: string, password: string) => {
      const normalized = email.trim().toLowerCase();
      const user = state.users.find((u) => u.email.toLowerCase() === normalized);
      if (!user) {
        return { ok: false, error: 'No account found with this email address.' };
      }
      if (user.password !== password) {
        return { ok: false, error: 'Incorrect password. Use password123 for demo accounts.' };
      }
      if (user.status === 'suspended') {
        return { ok: false, error: 'This account has been suspended.' };
      }
      setSessionUserId(user.id);
      showToast(`Signed in as ${user.name}`);
      return { ok: true, user };
    },
    [state.users, showToast]
  );

  const loginAsDemoUser = useCallback(
    (userId: string) => {
      const user = state.users.find((u) => u.id === userId) ?? null;
      if (user) {
        setSessionUserId(user.id);
        showToast(`Signed in as ${user.name}`);
      }
      return user;
    },
    [state.users, showToast]
  );

  const register = useCallback(
    (params: { name: string; email: string; password: string; phone: string; referralCode?: string }) => {
      const normalized = params.email.trim().toLowerCase();
      if (!params.name.trim() || !normalized || params.password.length < 6) {
        return { ok: false, error: 'Please provide your name, email, and a password of at least 6 characters.' };
      }
      if (state.users.some((u) => u.email.toLowerCase() === normalized)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      let sponsorId: string | null = 'u-admin';
      if (params.referralCode?.trim()) {
        const sponsor = state.users.find(
          (u) => u.referralCode.toUpperCase() === params.referralCode!.trim().toUpperCase()
        );
        if (sponsor) {
          sponsorId = sponsor.id;
        }
      } else if (attribution?.affiliateId) {
        sponsorId = attribution.affiliateId;
      }

      const prefix = params.name
        .trim()
        .split(/\s+/)[0]
        .replace(/[^a-zA-Z]/g, '')
        .slice(0, 6)
        .toUpperCase() || 'USER';
      const uniqueNum = Math.floor(100 + Math.random() * 899);

      const newUser: User = {
        id: `u-${Date.now()}`,
        name: params.name.trim(),
        email: normalized,
        password: params.password,
        phone: params.phone.trim() || '+212 600 00 00 00',
        role: 'customer',
        status: 'active',
        referralCode: `REF-${prefix}${uniqueNum}`,
        sponsorId,
        affiliateStatus: state.settings.affiliateAutoApprove ? 'approved' : 'none',
        walletBalance: 0,
        programBalances: { affiliate: 0, mlm: 0, cashback: 0 },
        createdAt: new Date().toISOString(),
        addresses: [],
      };

      setState((prev) => ({ ...prev, users: [...prev.users, newUser] }));
      setSessionUserId(newUser.id);
      showToast(`Welcome to ${state.settings.storeName}, ${newUser.name}`);
      return { ok: true, user: newUser };
    },
    [state.users, state.settings.affiliateAutoApprove, state.settings.storeName, attribution, showToast]
  );

  const syncAuthenticatedUser = useCallback(
    (backendUser: BackendUser): User => {
      const mapped: User = {
        id: backendUser.id,
        name: backendUser.name,
        email: backendUser.email,
        password: '',
        phone: backendUser.phone || '',
        role: backendUser.role,
        status: backendUser.status,
        referralCode: backendUser.referralCode,
        sponsorId: backendUser.sponsorId ?? null,
        affiliateStatus: backendUser.affiliateStatus,
        affiliateCommissionOverride:
          backendUser.affiliateCommissionOverride != null
            ? Number(backendUser.affiliateCommissionOverride)
            : undefined,
        affiliateCommissionType: backendUser.affiliateCommissionType ?? undefined,
        walletBalance: Number(backendUser.walletBalance ?? 0),
        programBalances: backendUser.programBalances ?? { affiliate: 0, mlm: 0, cashback: 0 },
        payoutPreference: backendUser.payoutPreference ?? undefined,
        createdAt: backendUser.createdAt,
        addresses: backendUser.addresses ?? [],
      };
      setState((prev) => {
        const exists = prev.users.some((u) => u.id === mapped.id);
        return {
          ...prev,
          users: exists
            ? prev.users.map((u) => (u.id === mapped.id ? { ...u, ...mapped } : u))
            : [...prev.users, mapped],
        };
      });
      setSessionUserId(mapped.id);
      void refreshFromDatabase();
      showToast(`Signed in as ${mapped.name}`);
      return mapped;
    },
    [showToast, refreshFromDatabase]
  );

  const logout = useCallback(() => {
    setSessionUserId(null);
    logoutWithApi().catch(() => {}).finally(() => {
      void refreshFromDatabase();
    });
    showToast('Signed out', 'info');
  }, [showToast, refreshFromDatabase]);

  const updateProfile = useCallback(
    (updates: Partial<Pick<User, 'name' | 'phone' | 'addresses'>>) => {
      if (!sessionUserId) return;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === sessionUserId ? { ...u, ...updates } : u)),
      }));
      if (updates.name !== undefined || updates.phone !== undefined) {
        void apiFetch('/api/v1/users/me', {
          method: 'PATCH',
          body: JSON.stringify({
            ...(updates.name !== undefined ? { name: updates.name } : {}),
            ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
          }),
        }).catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to update profile: ${err.message}` : 'Failed to update profile',
            'error'
          );
        });
      }
      showToast('Profile updated');
    },
    [sessionUserId, showToast]
  );

  // Cart Actions
  const addToCart = useCallback(
    (productId: string, qty = 1, variationId?: string) => {
      const product = state.products.find((p) => p.id === productId);
      if (!product) {
        showToast('Product not found', 'error');
        return;
      }

      const isVariable = getProductType(product) === 'variable';
      let selectedVariation = variationId
        ? product.variations?.find((v) => v.id === variationId && v.enabled)
        : undefined;
      if (isVariable && !variationId) {
        selectedVariation = product.variations?.find((v) => v.enabled && v.stockQty > 0);
      }

      if (isVariable && !selectedVariation) {
        showToast('Selected option is out of stock', 'error');
        return;
      }

      const maxStock = selectedVariation ? selectedVariation.stockQty : product.stockQty;
      if (maxStock <= 0) {
        showToast('Selected option is out of stock', 'error');
        return;
      }

      const safeQty = Math.max(1, Math.floor(qty));
      const resolvedVariationId = selectedVariation?.id;
      const variationLabel = selectedVariation
        ? formatVariationLabel(selectedVariation.attributes)
        : undefined;

      setCart((prev) => {
        const existing = prev.find(
          (i) => i.productId === productId && (i.variationId ?? '') === (resolvedVariationId ?? '')
        );
        if (existing) {
          return prev.map((i) =>
            i.productId === productId && (i.variationId ?? '') === (resolvedVariationId ?? '')
              ? { ...i, quantity: Math.min(maxStock, i.quantity + safeQty) }
              : i
          );
        }
        return [
          ...prev,
          {
            productId,
            variationId: resolvedVariationId,
            variationLabel,
            quantity: Math.min(maxStock, safeQty),
          },
        ];
      });
      setCartOpen(true);
      showToast(
        variationLabel
          ? `Added ${product.title} (${variationLabel}) to bag`
          : `Added ${product.title} to bag`
      );
    },
    [state.products, showToast]
  );

  const updateCartQty = useCallback(
    (productId: string, qty: number, variationId?: string) => {
      const matchKey = variationId ?? '';
      if (qty <= 0) {
        setCart((prev) =>
          prev.filter((i) => !(i.productId === productId && (i.variationId ?? '') === matchKey))
        );
        return;
      }

      const product = state.products.find((p) => p.id === productId);
      const selectedVariation =
        product && variationId
          ? product.variations?.find((v) => v.id === variationId && v.enabled)
          : undefined;
      const maxStock = product
        ? selectedVariation
          ? selectedVariation.stockQty
          : getProductType(product) === 'variable'
            ? 0
            : product.stockQty
        : qty;

      const clampedQty = Math.min(Math.max(1, Math.floor(qty)), Math.max(0, maxStock));
      if (clampedQty <= 0) {
        showToast('Selected option is out of stock', 'error');
        setCart((prev) =>
          prev.filter((i) => !(i.productId === productId && (i.variationId ?? '') === matchKey))
        );
        return;
      }
      if (qty > maxStock) {
        showToast(`Only ${maxStock} left in stock`, 'info');
      }

      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && (i.variationId ?? '') === matchKey
            ? { ...i, quantity: clampedQty }
            : i
        )
      );
    },
    [state.products, showToast]
  );

  const removeFromCart = useCallback((productId: string, variationId?: string) => {
    const matchKey = variationId ?? '';
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && (i.variationId ?? '') === matchKey))
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  // Wholesale Cart Actions (strictly isolated from public storefront retail bag)
  const addToWholesaleCart = useCallback(
    (productId: string, qty = 1, variationId?: string) => {
      const product = state.products.find((p) => p.id === productId);
      if (!product) {
        showToast('Product not found', 'error');
        return;
      }

      const isVariable = getProductType(product) === 'variable';
      let selectedVariation = variationId
        ? product.variations?.find((v) => v.id === variationId && v.enabled)
        : undefined;
      if (isVariable && !variationId) {
        selectedVariation = product.variations?.find((v) => v.enabled && v.stockQty > 0);
      }

      if (isVariable && !selectedVariation) {
        showToast('Selected option is out of stock', 'error');
        return;
      }

      const wsPrice = getWholesaleUnitPrice(product, selectedVariation?.id);
      if (wsPrice === null) {
        showToast('This product is not configured for wholesale pricing', 'error');
        return;
      }

      const maxStock = selectedVariation ? selectedVariation.stockQty : product.stockQty;
      if (maxStock <= 0) {
        showToast('Selected option is out of stock', 'error');
        return;
      }

      const safeQty = Math.max(1, Math.floor(qty));
      const resolvedVariationId = selectedVariation?.id;
      const variationLabel = selectedVariation
        ? formatVariationLabel(selectedVariation.attributes)
        : undefined;

      setWholesaleCart((prev) => {
        const existing = prev.find(
          (i) => i.productId === productId && (i.variationId ?? '') === (resolvedVariationId ?? '')
        );
        if (existing) {
          return prev.map((i) =>
            i.productId === productId && (i.variationId ?? '') === (resolvedVariationId ?? '')
              ? { ...i, quantity: Math.min(maxStock, i.quantity + safeQty) }
              : i
          );
        }
        return [
          ...prev,
          {
            productId,
            variationId: resolvedVariationId,
            variationLabel,
            quantity: Math.min(maxStock, safeQty),
          },
        ];
      });
      showToast(
        variationLabel
          ? `Added ${safeQty}× ${product.title} (${variationLabel}) to wholesale order`
          : `Added ${safeQty}× ${product.title} to wholesale order`
      );
    },
    [state.products, showToast]
  );

  const updateWholesaleCartQty = useCallback(
    (productId: string, qty: number, variationId?: string) => {
      const matchKey = variationId ?? '';
      if (qty <= 0) {
        setWholesaleCart((prev) =>
          prev.filter((i) => !(i.productId === productId && (i.variationId ?? '') === matchKey))
        );
        return;
      }

      const product = state.products.find((p) => p.id === productId);
      const selectedVariation =
        product && variationId
          ? product.variations?.find((v) => v.id === variationId && v.enabled)
          : undefined;
      const maxStock = product
        ? selectedVariation
          ? selectedVariation.stockQty
          : getProductType(product) === 'variable'
            ? 0
            : product.stockQty
        : qty;

      const clampedQty = Math.min(Math.max(1, Math.floor(qty)), Math.max(0, maxStock));
      if (clampedQty <= 0) {
        showToast('Selected option is out of stock', 'error');
        setWholesaleCart((prev) =>
          prev.filter((i) => !(i.productId === productId && (i.variationId ?? '') === matchKey))
        );
        return;
      }
      if (qty > maxStock) {
        showToast(`Only ${maxStock} left in stock`, 'info');
      }

      setWholesaleCart((prev) =>
        prev.map((i) =>
          i.productId === productId && (i.variationId ?? '') === matchKey
            ? { ...i, quantity: clampedQty }
            : i
        )
      );
    },
    [state.products, showToast]
  );

  const removeFromWholesaleCart = useCallback((productId: string, variationId?: string) => {
    const matchKey = variationId ?? '';
    setWholesaleCart((prev) =>
      prev.filter((i) => !(i.productId === productId && (i.variationId ?? '') === matchKey))
    );
  }, []);

  const clearWholesaleCart = useCallback(() => {
    setWholesaleCart([]);
  }, []);

  const placeWholesaleOrder = useCallback(
    (input: PlaceOrderInput) => {
      const configuredMinWholesaleQty = Math.max(
        1,
        Math.floor(state.settings.wholesaleMinOrderQty || DEFAULT_WHOLESALE_MIN_ORDER_QTY)
      );
      const validation = validateWholesaleOrder(
        wholesaleCart,
        state.products,
        configuredMinWholesaleQty
      );
      if (!validation.ok) {
        return { ok: false, error: validation.error };
      }

      if (
        !input.customerName.trim() ||
        !input.customerEmail.trim() ||
        !input.line1.trim() ||
        !input.city.trim()
      ) {
        return { ok: false, error: 'Please complete all required shipping details.' };
      }

      const buyerId = currentUser?.id ?? null;
      const gateway =
        input.paymentMethod === 'wallet'
          ? { id: 'wallet' as const, title: 'Wallet Balance', fee: 0, enabled: true }
          : state.paymentGateways.find((g) => g.id === input.paymentMethod && g.enabled);
      if (!gateway) {
        return { ok: false, error: 'Selected payment method is currently unavailable.' };
      }

      const orderItems = validation.summary.lines.map((line) => ({
        productId: line.productId,
        variationId: line.variationId,
        variationLabel: line.variationLabel,
        title: line.variationLabel ? `${line.product.title} (${line.variationLabel})` : line.product.title,
        sku: line.sku,
        quantity: line.quantity,
        unitPrice: line.wholesaleUnitPrice,
        total: line.lineTotal,
      }));

      const coupon = input.couponCode
        ? state.coupons.find(
            (c) => c.code.toUpperCase() === input.couponCode!.trim().toUpperCase() && c.active
          )
        : null;

      const baseTotals = calculateOrderTotals({
        items: orderItems,
        coupon,
        flatShippingFee: state.settings.flatShippingFee,
        freeShippingThreshold: state.settings.freeShippingThreshold,
        freeShippingByQtyEnabled: state.settings.freeShippingByQtyEnabled,
        freeShippingMinQty: state.settings.freeShippingMinQty,
        vatRate: state.settings.vatRate,
        paymentFee: 0,
      });

      const walletEval = calculateWalletCheckoutApplication({
        baseOrderTotal: baseTotals.total,
        gatewayFee: gateway.fee,
        paymentMethod: input.paymentMethod,
        useWalletBalance: Boolean(input.useWalletBalance),
        walletBalance: currentUser?.walletBalance ?? 0,
        hasAccount: Boolean(buyerId),
      });

      if (!walletEval.ok) {
        return { ok: false, error: walletEval.error ?? 'Unable to apply wallet balance.' };
      }

      const totals = calculateOrderTotals({
        items: orderItems,
        coupon,
        flatShippingFee: state.settings.flatShippingFee,
        freeShippingThreshold: state.settings.freeShippingThreshold,
        freeShippingByQtyEnabled: state.settings.freeShippingByQtyEnabled,
        freeShippingMinQty: state.settings.freeShippingMinQty,
        vatRate: state.settings.vatRate,
        paymentFee: walletEval.effectivePaymentFee,
      });

      const effectiveMethod = walletEval.effectivePaymentMethod;
      const effectiveGatewayTitle =
        effectiveMethod === 'wallet' ? 'Wallet Balance' : gateway.title;

      const orderId = `ord-ws-${Date.now()}`;
      const orderNum = `WS-2026-${1006 + state.orders.length}`;
      const nowIso = new Date().toISOString();

      const status: OrderStatus = effectiveMethod === 'wire' ? 'awaiting_wire' : 'processing';
      const paymentStatus =
        effectiveMethod === 'wallet'
          ? 'paid'
          : effectiveMethod === 'wire'
            ? 'awaiting_wire'
            : effectiveMethod === 'cod'
              ? 'pending'
              : 'paid';

      const maxDepth = getMaxConfiguredMlmDepth(state.mlmLevels, state.settings.categoryMlmRules);
      const sponsorChain = resolveSponsorChain(buyerId, state.users, maxDepth);

      const priorQualifyingCount = countCustomerQualifyingOrders({
        orders: state.orders,
        userId: buyerId,
        customerEmail: input.customerEmail,
      });
      const cashbackEval = calculateOrderCashback({
        subtotal: totals.subtotal,
        discount: totals.discount,
        items: orderItems,
        priorQualifyingOrderCount: priorQualifyingCount,
        settings: state.settings,
        hasAccount: Boolean(buyerId),
      });
      const cashbackStatus: Order['cashbackStatus'] = cashbackEval.eligible
        ? shouldCreditCashbackImmediately(status)
          ? 'credited'
          : 'pending'
        : undefined;

      const orderNotes = [
        {
          id: `note-${Date.now()}`,
          author: 'System',
          text:
            walletEval.walletApplied > 0 && !walletEval.isFullWalletPayment
              ? `Wholesale order (${validation.summary.totalUnits} total units) placed via ${effectiveGatewayTitle} (${formatMoney(walletEval.walletApplied, 'MAD')} paid from wallet, ${formatMoney(walletEval.amountDue, 'MAD')} remaining).`
              : `Wholesale order (${validation.summary.totalUnits} total units) placed via ${effectiveGatewayTitle}.`,
          createdAt: nowIso,
        },
      ];

      if (cashbackEval.eligible) {
        orderNotes.push({
          id: `note-${Date.now()}-cb`,
          author: 'System',
          text: `Cashback reward of ${formatMoney(cashbackEval.cashbackAmount, 'MAD')} (${
            cashbackEval.cashbackType === 'percentage'
              ? `${cashbackEval.rateOrAmount}% per item`
              : `${cashbackEval.rateOrAmount} MAD / item × ${cashbackEval.itemCount} items`
          } · Order #${cashbackEval.orderSequence}) ${
            cashbackStatus === 'credited' ? 'credited to customer wallet' : 'pending payment confirmation'
          }.`,
          createdAt: nowIso,
        });
      }

      const wholesaleWalletSpend =
        buyerId && walletEval.walletApplied > 0 && currentUser
          ? deductCombinedWalletForOrder({
              user: currentUser,
              amountToSpend: walletEval.walletApplied,
            })
          : null;

      const newOrder: Order = {
        id: orderId,
        number: orderNum,
        orderType: 'wholesale',
        userId: buyerId,
        customerName: input.customerName.trim(),
        customerEmail: input.customerEmail.trim(),
        customerPhone: input.customerPhone.trim(),
        status,
        subtotal: totals.subtotal,
        discount: totals.discount,
        couponCode: coupon?.code,
        shipping: totals.shipping,
        tax: totals.tax,
        total: totals.total,
        currency: 'MAD',
        paymentMethod: effectiveMethod,
        paymentStatus,
        transactionId:
          effectiveMethod === 'wallet'
            ? `WLT-${Math.floor(10000000 + Math.random() * 89999999)}`
            : effectiveMethod === 'paypal'
              ? `PAYID-${Math.random().toString(36).slice(2, 9).toUpperCase()}`
              : effectiveMethod === 'youcan_pay'
                ? `YCP-${Math.floor(10000000 + Math.random() * 89999999)}`
                : undefined,
        affiliateId: null,
        affiliateCode: null,
        sponsorChainSnapshot: sponsorChain,
        shippingAddress: {
          fullName: input.customerName.trim(),
          phone: input.customerPhone.trim(),
          city: input.city.trim(),
          country: input.country.trim() || 'Morocco',
          line1: input.line1.trim(),
          postalCode: input.postalCode.trim() || '20000',
        },
        items: orderItems,
        notes: orderNotes,
        cashbackAmount: cashbackEval.cashbackAmount,
        cashbackStatus,
        cashbackType: cashbackEval.eligible ? cashbackEval.cashbackType : undefined,
        cashbackRateOrAmount: cashbackEval.eligible ? cashbackEval.rateOrAmount : undefined,
        customerOrderSequence: cashbackEval.orderSequence,
        walletAmountUsed: walletEval.walletApplied > 0 ? walletEval.walletApplied : undefined,
        walletSourceBreakdown: wholesaleWalletSpend?.breakdown,
        createdAt: nowIso,
      };

      const generatedCommissions = calculateOrderCommissions({
        order: newOrder,
        users: state.users,
        products: state.products,
        categories: state.categories,
        mlmLevels: state.mlmLevels,
        settings: state.settings,
        createdAt: nowIso,
      });

      setState((prev) => {
        const updatedProducts = prev.products.map((p) => {
          const matchingItems = orderItems.filter((oi) => oi.productId === p.id);
          if (matchingItems.length === 0) return p;

          if (getProductType(p) === 'variable' && (p.variations?.length ?? 0) > 0) {
            const nextVariations = (p.variations ?? []).map((v) => {
              const orderedVarQty = matchingItems
                .filter((oi) => oi.variationId === v.id)
                .reduce((sum, oi) => sum + oi.quantity, 0);
              if (orderedVarQty === 0) return v;
              return { ...v, stockQty: Math.max(0, v.stockQty - orderedVarQty) };
            });
            return normalizeProductSummaryFields({ ...p, variations: nextVariations });
          }

          const totalQty = matchingItems.reduce((sum, oi) => sum + oi.quantity, 0);
          return { ...p, stockQty: Math.max(0, p.stockQty - totalQty) };
        });

        let updatedUsers = prev.users;
        const orderWalletTxs: WalletTransaction[] = [];
        const creditCashbackNow =
          Boolean(buyerId) && cashbackStatus === 'credited' && cashbackEval.cashbackAmount > 0;
        const debitWalletNow = Boolean(buyerId) && walletEval.walletApplied > 0;

        if (buyerId && (debitWalletNow || creditCashbackNow)) {
          updatedUsers = prev.users.map((u) => {
            if (u.id !== buyerId) return u;
            const seq = computeSequentialOrderWalletBalances({
              startingBalance: u.walletBalance,
              walletDebit: debitWalletNow ? walletEval.walletApplied : 0,
              cashbackCredit: creditCashbackNow ? cashbackEval.cashbackAmount : 0,
            });
            let workingUser: User = u;
            if (debitWalletNow) {
              const spendResult = deductCombinedWalletForOrder({
                user: workingUser,
                amountToSpend: walletEval.walletApplied,
              });
              workingUser = {
                ...workingUser,
                walletBalance: spendResult.nextWalletBalance,
                programBalances: spendResult.nextProgramBalances,
              };
              orderWalletTxs.push({
                id: `wt-ord-${orderId}`,
                userId: u.id,
                type: 'debit',
                amount: -walletEval.walletApplied,
                description: walletEval.isFullWalletPayment
                  ? `Wholesale order payment — ${orderNum} (Paid in full from combined wallet)`
                  : `Wholesale wallet credit applied — ${orderNum}`,
                referenceId: orderId,
                balanceAfter: seq.balanceAfterDebit,
                createdAt: nowIso,
              });
            }
            if (creditCashbackNow) {
              const cbDelta = applyProgramBalanceDelta(
                workingUser,
                'cashback',
                cashbackEval.cashbackAmount
              );
              workingUser = {
                ...workingUser,
                walletBalance: cbDelta.walletBalance,
                programBalances: cbDelta.programBalances,
              };
              orderWalletTxs.unshift({
                id: `wt-cb-${orderId}`,
                userId: u.id,
                type: 'credit',
                amount: cashbackEval.cashbackAmount,
                description: `Cashback reward — Order ${orderNum} (${
                  cashbackEval.cashbackType === 'percentage'
                    ? `${cashbackEval.rateOrAmount}%`
                    : `${cashbackEval.rateOrAmount} MAD fixed`
                } · Order #${cashbackEval.orderSequence})`,
                referenceId: orderId,
                balanceAfter: seq.finalBalance,
                createdAt: nowIso,
              });
            }
            return {
              ...workingUser,
              walletBalance: seq.finalBalance,
            };
          });
        }

        return {
          ...prev,
          products: updatedProducts,
          users: updatedUsers,
          orders: [newOrder, ...prev.orders],
          commissions: [...generatedCommissions, ...prev.commissions],
          walletTransactions: [...orderWalletTxs, ...prev.walletTransactions],
        };
      });

      setWholesaleCart([]);
      void apiFetch('/api/v1/orders', {
        method: 'POST',
        body: JSON.stringify({
          orderType: 'wholesale',
          items: wholesaleCart.map((c) => ({
            productId: c.productId,
            ...(c.variationId ? { variationId: c.variationId } : {}),
            quantity: c.quantity,
          })),
          customerName: input.customerName.trim(),
          customerEmail: input.customerEmail.trim(),
          customerPhone: input.customerPhone.trim() || '+212 600 000 000',
          shippingAddress: {
            fullName: input.customerName.trim(),
            phone: input.customerPhone.trim() || '+212 600 000 000',
            country: input.country.trim() || 'Morocco',
            city: input.city.trim(),
            line1: input.line1.trim(),
            postalCode: input.postalCode.trim() || '20000',
          },
          paymentMethod: input.paymentMethod,
          useWalletBalance: Boolean(input.useWalletBalance),
          currency,
        }),
      })
        .then(() => refreshFromDatabase())
        .catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to persist wholesale order: ${err.message}` : 'Failed to persist wholesale order',
            'error'
          );
          void refreshFromDatabase();
        });
      showToast(
        cashbackStatus === 'credited' && cashbackEval.cashbackAmount > 0
          ? `Wholesale order ${orderNum} confirmed · +${formatMoney(cashbackEval.cashbackAmount, currency)} cashback credited`
          : walletEval.isFullWalletPayment
            ? `Wholesale order ${orderNum} paid with Wallet Balance`
            : `Wholesale order ${orderNum} confirmed`
      );
      return { ok: true, order: newOrder };
    },
    [wholesaleCart, state, currentUser, currency, showToast, refreshFromDatabase]
  );

  // Place Order + Live Commission Calculation
  const placeOrder = useCallback(
    (input: PlaceOrderInput) => {
      if (cart.length === 0) {
        return { ok: false, error: 'Your bag is empty.' };
      }
      if (!input.customerName.trim() || !input.customerEmail.trim() || !input.line1.trim() || !input.city.trim()) {
        return { ok: false, error: 'Please complete all required shipping details.' };
      }

      const buyerId = currentUser?.id ?? null;
      const gateway =
        input.paymentMethod === 'wallet'
          ? { id: 'wallet' as const, title: 'Wallet Balance', fee: 0, enabled: true }
          : state.paymentGateways.find((g) => g.id === input.paymentMethod && g.enabled);
      if (!gateway) {
        return { ok: false, error: 'Selected payment method is currently unavailable.' };
      }

      const orderItems = cart
        .map((ci) => {
          const prod = state.products.find((p) => p.id === ci.productId);
          if (!prod) return null;
          const variation = ci.variationId
            ? prod.variations?.find((v) => v.id === ci.variationId)
            : undefined;
          const unitPrice = variation
            ? getEffectiveVariationPrice(variation)
            : getEffectiveProductPrice(prod);
          const variationLabel =
            ci.variationLabel || (variation ? formatVariationLabel(variation.attributes) : undefined);
          return {
            productId: prod.id,
            variationId: variation?.id,
            variationLabel,
            title: variationLabel ? `${prod.title} (${variationLabel})` : prod.title,
            sku: variation?.sku || prod.sku,
            quantity: ci.quantity,
            unitPrice,
            total: roundMoney(unitPrice * ci.quantity),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const coupon = input.couponCode
        ? state.coupons.find(
            (c) => c.code.toUpperCase() === input.couponCode!.trim().toUpperCase() && c.active
          )
        : null;

      const baseTotals = calculateOrderTotals({
        items: orderItems,
        coupon,
        flatShippingFee: state.settings.flatShippingFee,
        freeShippingThreshold: state.settings.freeShippingThreshold,
        freeShippingByQtyEnabled: state.settings.freeShippingByQtyEnabled,
        freeShippingMinQty: state.settings.freeShippingMinQty,
        vatRate: state.settings.vatRate,
        paymentFee: 0,
      });

      const walletEval = calculateWalletCheckoutApplication({
        baseOrderTotal: baseTotals.total,
        gatewayFee: gateway.fee,
        paymentMethod: input.paymentMethod,
        useWalletBalance: Boolean(input.useWalletBalance),
        walletBalance: currentUser?.walletBalance ?? 0,
        hasAccount: Boolean(buyerId),
      });

      if (!walletEval.ok) {
        return { ok: false, error: walletEval.error ?? 'Unable to apply wallet balance.' };
      }

      const totals = calculateOrderTotals({
        items: orderItems,
        coupon,
        flatShippingFee: state.settings.flatShippingFee,
        freeShippingThreshold: state.settings.freeShippingThreshold,
        freeShippingByQtyEnabled: state.settings.freeShippingByQtyEnabled,
        freeShippingMinQty: state.settings.freeShippingMinQty,
        vatRate: state.settings.vatRate,
        paymentFee: walletEval.effectivePaymentFee,
      });

      const effectiveMethod = walletEval.effectivePaymentMethod;
      const effectiveGatewayTitle =
        effectiveMethod === 'wallet' ? 'Wallet Balance' : gateway.title;

      const orderId = `ord-${Date.now()}`;
      const orderNum = `DA-2026-${1006 + state.orders.length}`;
      const nowIso = new Date().toISOString();

      const status: OrderStatus = effectiveMethod === 'wire' ? 'awaiting_wire' : 'processing';

      const paymentStatus =
        effectiveMethod === 'wallet'
          ? 'paid'
          : effectiveMethod === 'wire'
            ? 'awaiting_wire'
            : effectiveMethod === 'cod'
              ? 'pending'
              : 'paid';

      const maxDepth = getMaxConfiguredMlmDepth(state.mlmLevels, state.settings.categoryMlmRules);
      const sponsorChain = resolveSponsorChain(buyerId, state.users, maxDepth);

      const activeAffId =
        attribution && attribution.expiresAt > Date.now() ? attribution.affiliateId : null;
      const activeAffCode =
        attribution && attribution.expiresAt > Date.now() ? attribution.code : null;

      const priorQualifyingCount = countCustomerQualifyingOrders({
        orders: state.orders,
        userId: buyerId,
        customerEmail: input.customerEmail,
      });
      const cashbackEval = calculateOrderCashback({
        subtotal: totals.subtotal,
        discount: totals.discount,
        items: orderItems,
        priorQualifyingOrderCount: priorQualifyingCount,
        settings: state.settings,
        hasAccount: Boolean(buyerId),
      });
      const cashbackStatus: Order['cashbackStatus'] = cashbackEval.eligible
        ? shouldCreditCashbackImmediately(status)
          ? 'credited'
          : 'pending'
        : undefined;

      const orderNotes = [
        {
          id: `note-${Date.now()}`,
          author: 'System',
          text:
            walletEval.walletApplied > 0 && !walletEval.isFullWalletPayment
              ? `Order placed via ${effectiveGatewayTitle} (${formatMoney(walletEval.walletApplied, 'MAD')} paid from wallet, ${formatMoney(walletEval.amountDue, 'MAD')} remaining).`
              : `Order placed via ${effectiveGatewayTitle}.`,
          createdAt: nowIso,
        },
      ];

      if (cashbackEval.eligible) {
        orderNotes.push({
          id: `note-${Date.now()}-cb`,
          author: 'System',
          text: `Cashback reward of ${formatMoney(cashbackEval.cashbackAmount, 'MAD')} (${
            cashbackEval.cashbackType === 'percentage'
              ? `${cashbackEval.rateOrAmount}% per item`
              : `${cashbackEval.rateOrAmount} MAD / item × ${cashbackEval.itemCount} items`
          } · Order #${cashbackEval.orderSequence}) ${
            cashbackStatus === 'credited' ? 'credited to customer wallet' : 'pending payment confirmation'
          }.`,
          createdAt: nowIso,
        });
      }

      const retailWalletSpend =
        buyerId && walletEval.walletApplied > 0 && currentUser
          ? deductCombinedWalletForOrder({
              user: currentUser,
              amountToSpend: walletEval.walletApplied,
            })
          : null;

      const newOrder: Order = {
        id: orderId,
        number: orderNum,
        userId: buyerId,
        customerName: input.customerName.trim(),
        customerEmail: input.customerEmail.trim(),
        customerPhone: input.customerPhone.trim(),
        status,
        subtotal: totals.subtotal,
        discount: totals.discount,
        couponCode: coupon?.code,
        shipping: totals.shipping,
        tax: totals.tax,
        total: totals.total,
        currency: 'MAD',
        paymentMethod: effectiveMethod,
        paymentStatus,
        transactionId:
          effectiveMethod === 'wallet'
            ? `WLT-${Math.floor(10000000 + Math.random() * 89999999)}`
            : effectiveMethod === 'paypal'
              ? `PAYID-${Math.random().toString(36).slice(2, 9).toUpperCase()}`
              : effectiveMethod === 'youcan_pay'
                ? `YCP-${Math.floor(10000000 + Math.random() * 89999999)}`
                : undefined,
        affiliateId: activeAffId,
        affiliateCode: activeAffCode,
        sponsorChainSnapshot: sponsorChain,
        shippingAddress: {
          fullName: input.customerName.trim(),
          phone: input.customerPhone.trim(),
          city: input.city.trim(),
          country: input.country.trim() || 'Morocco',
          line1: input.line1.trim(),
          postalCode: input.postalCode.trim() || '20000',
        },
        items: orderItems,
        notes: orderNotes,
        cashbackAmount: cashbackEval.cashbackAmount,
        cashbackStatus,
        cashbackType: cashbackEval.eligible ? cashbackEval.cashbackType : undefined,
        cashbackRateOrAmount: cashbackEval.eligible ? cashbackEval.rateOrAmount : undefined,
        customerOrderSequence: cashbackEval.orderSequence,
        walletAmountUsed: walletEval.walletApplied > 0 ? walletEval.walletApplied : undefined,
        walletSourceBreakdown: retailWalletSpend?.breakdown,
        createdAt: nowIso,
      };

      const generatedCommissions = calculateOrderCommissions({
        order: newOrder,
        users: state.users,
        products: state.products,
        categories: state.categories,
        mlmLevels: state.mlmLevels,
        settings: state.settings,
        createdAt: nowIso,
      });

      setState((prev) => {
        // Deduct product & variation stock
        const updatedProducts = prev.products.map((p) => {
          const matchingItems = orderItems.filter((oi) => oi.productId === p.id);
          if (matchingItems.length === 0) return p;

          if (getProductType(p) === 'variable' && (p.variations?.length ?? 0) > 0) {
            const nextVariations = (p.variations ?? []).map((v) => {
              const orderedVarQty = matchingItems
                .filter((oi) => oi.variationId === v.id)
                .reduce((sum, oi) => sum + oi.quantity, 0);
              if (orderedVarQty === 0) return v;
              return { ...v, stockQty: Math.max(0, v.stockQty - orderedVarQty) };
            });
            return normalizeProductSummaryFields({ ...p, variations: nextVariations });
          }

          const totalQty = matchingItems.reduce((sum, oi) => sum + oi.quantity, 0);
          return { ...p, stockQty: Math.max(0, p.stockQty - totalQty) };
        });

        // Apply wallet debit (combining all earnings) and cashback credit (if eligible 2nd+ order) sequentially
        let updatedUsers = prev.users;
        const orderWalletTxs: WalletTransaction[] = [];
        const creditCashbackNow =
          Boolean(buyerId) && cashbackStatus === 'credited' && cashbackEval.cashbackAmount > 0;
        const debitWalletNow = Boolean(buyerId) && walletEval.walletApplied > 0;

        if (buyerId && (debitWalletNow || creditCashbackNow)) {
          updatedUsers = prev.users.map((u) => {
            if (u.id !== buyerId) return u;
            const seq = computeSequentialOrderWalletBalances({
              startingBalance: u.walletBalance,
              walletDebit: debitWalletNow ? walletEval.walletApplied : 0,
              cashbackCredit: creditCashbackNow ? cashbackEval.cashbackAmount : 0,
            });
            let workingUser: User = u;
            if (debitWalletNow) {
              const spendResult = deductCombinedWalletForOrder({
                user: workingUser,
                amountToSpend: walletEval.walletApplied,
              });
              workingUser = {
                ...workingUser,
                walletBalance: spendResult.nextWalletBalance,
                programBalances: spendResult.nextProgramBalances,
              };
              orderWalletTxs.push({
                id: `wt-ord-${orderId}`,
                userId: u.id,
                type: 'debit',
                amount: -walletEval.walletApplied,
                description: walletEval.isFullWalletPayment
                  ? `Order payment — ${orderNum} (Paid in full from combined wallet)`
                  : `Wallet credit applied — Order ${orderNum}`,
                referenceId: orderId,
                balanceAfter: seq.balanceAfterDebit,
                createdAt: nowIso,
              });
            }
            if (creditCashbackNow) {
              const cbDelta = applyProgramBalanceDelta(
                workingUser,
                'cashback',
                cashbackEval.cashbackAmount
              );
              workingUser = {
                ...workingUser,
                walletBalance: cbDelta.walletBalance,
                programBalances: cbDelta.programBalances,
              };
              orderWalletTxs.unshift({
                id: `wt-cb-${orderId}`,
                userId: u.id,
                type: 'credit',
                amount: cashbackEval.cashbackAmount,
                description: `Cashback reward — Order ${orderNum} (${
                  cashbackEval.cashbackType === 'percentage'
                    ? `${cashbackEval.rateOrAmount}%`
                    : `${cashbackEval.rateOrAmount} MAD fixed`
                } · Order #${cashbackEval.orderSequence})`,
                referenceId: orderId,
                balanceAfter: seq.finalBalance,
                createdAt: nowIso,
              });
            }
            return {
              ...workingUser,
              walletBalance: seq.finalBalance,
            };
          });
        }

        // Update affiliate link conversions if attributed
        const updatedLinks = activeAffId
          ? prev.affiliateLinks.map((link, idx) => {
              if (link.affiliateId !== activeAffId) return link;
              // Attribute conversion to first matching link for this affiliate
              const firstForAff = prev.affiliateLinks.findIndex((l) => l.affiliateId === activeAffId);
              if (idx !== firstForAff) return link;
              const affComm = generatedCommissions.find((c) => c.source === 'affiliate')?.amount ?? 0;
              return {
                ...link,
                conversions: link.conversions + 1,
                revenue: roundMoney(link.revenue + totals.subtotal),
                commissionEarned: roundMoney(link.commissionEarned + affComm),
              };
            })
          : prev.affiliateLinks;

        return {
          ...prev,
          products: updatedProducts,
          users: updatedUsers,
          orders: [newOrder, ...prev.orders],
          commissions: [...generatedCommissions, ...prev.commissions],
          affiliateLinks: updatedLinks,
          walletTransactions: [...orderWalletTxs, ...prev.walletTransactions],
        };
      });

      setCart([]);
      void apiFetch('/api/v1/orders', {
        method: 'POST',
        body: JSON.stringify({
          orderType: 'retail',
          items: cart.map((c) => ({
            productId: c.productId,
            ...(c.variationId ? { variationId: c.variationId } : {}),
            quantity: c.quantity,
          })),
          customerName: input.customerName.trim(),
          customerEmail: input.customerEmail.trim(),
          customerPhone: input.customerPhone.trim() || '+212 600 000 000',
          shippingAddress: {
            fullName: input.customerName.trim(),
            phone: input.customerPhone.trim() || '+212 600 000 000',
            country: input.country.trim() || 'Morocco',
            city: input.city.trim(),
            line1: input.line1.trim(),
            postalCode: input.postalCode.trim() || '20000',
          },
          paymentMethod: input.paymentMethod,
          useWalletBalance: Boolean(input.useWalletBalance),
          ...(input.couponCode?.trim() ? { couponCode: input.couponCode.trim() } : {}),
          ...(attribution?.code ? { affiliateCode: attribution.code } : {}),
          currency,
        }),
      })
        .then(() => refreshFromDatabase())
        .catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to save order to database: ${err.message}` : 'Failed to save order to database',
            'error'
          );
          void refreshFromDatabase();
        });
      showToast(
        cashbackStatus === 'credited' && cashbackEval.cashbackAmount > 0
          ? `Order ${orderNum} confirmed · +${formatMoney(cashbackEval.cashbackAmount, currency)} cashback added to wallet`
          : walletEval.isFullWalletPayment
            ? `Order ${orderNum} paid with Wallet Balance`
            : `Order ${orderNum} confirmed`
      );
      return { ok: true, order: newOrder };
    },
    [cart, state, currentUser, attribution, currency, showToast, refreshFromDatabase]
  );

  const createAdminOrder = useCallback(
    (input: CreateAdminOrderInput) => {
      const result = buildAdminAssignedOrder({
        actor: currentUser,
        input,
        users: state.users,
        products: state.products,
        categories: state.categories,
        coupons: state.coupons,
        ordersCount: state.orders.length,
        existingOrders: state.orders,
        mlmLevels: state.mlmLevels,
        paymentGateways: state.paymentGateways,
        affiliateLinks: state.affiliateLinks,
        settings: state.settings,
      });

      if (!result.ok) {
        showToast(result.error, 'error');
        return { ok: false, error: result.error };
      }

      setState((prev) => ({
        ...prev,
        products: result.updatedProducts,
        users: result.updatedUsers,
        orders: [result.order, ...prev.orders],
        commissions: [...result.commissions, ...prev.commissions],
        affiliateLinks: result.updatedAffiliateLinks,
        walletTransactions: [...result.walletTransactions, ...prev.walletTransactions],
      }));

      showToast(`Order ${result.order.number} assigned to ${result.order.customerName}`);
      return { ok: true, order: result.order };
    },
    [currentUser, state, showToast]
  );

  const updateAdminOrder = useCallback(
    (orderId: string, input: UpdateAdminOrderInput) => {
      const targetOrder = state.orders.find((o) => o.id === orderId);
      if (!targetOrder) {
        const error = 'Order not found.';
        showToast(error, 'error');
        return { ok: false, error };
      }

      const result = applyAdminOrderEdit({
        actor: currentUser,
        order: targetOrder,
        input,
        users: state.users,
        products: state.products,
        categories: state.categories,
        commissions: state.commissions,
        mlmLevels: state.mlmLevels,
        settings: state.settings,
      });

      if (!result.ok) {
        showToast(result.error, 'error');
        return { ok: false, error: result.error };
      }

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? result.order : o)),
        products: result.updatedProducts,
        commissions: result.updatedCommissions,
        users: result.updatedUsers,
        walletTransactions: [...result.walletTransactions, ...prev.walletTransactions],
      }));

      void apiFetch(`/api/v1/admin/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          customerName: result.order.customerName,
          customerEmail: result.order.customerEmail,
          customerPhone: result.order.customerPhone,
          shippingAddress: result.order.shippingAddress,
          discount: result.order.discount,
          shipping: result.order.shipping,
          items: result.order.items.map((it) => ({
            productId: it.productId,
            ...(it.variationId ? { variationId: it.variationId } : {}),
            quantity: it.quantity,
            unitPrice: it.unitPrice,
          })),
        }),
      })
        .then(() => refreshFromDatabase())
        .catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to update order: ${err.message}` : 'Failed to update order',
            'error'
          );
          void refreshFromDatabase();
        });
      showToast(`Order ${result.order.number} updated`);
      return { ok: true, order: result.order };
    },
    [currentUser, state, showToast, refreshFromDatabase]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus, note?: string) => {
      setState((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order) return prev;
        const nowIso = new Date().toISOString();

        const nextPaymentStatus =
          status === 'completed' || status === 'delivered'
            ? 'paid'
            : status === 'refunded'
              ? 'refunded'
              : order.paymentStatus;

        let nextCashbackStatus = order.cashbackStatus;
        let nextWalletRefunded = order.walletRefunded;
        let updatedCommissions = prev.commissions;
        let updatedUsers = prev.users;
        const newWalletTxs: WalletTransaction[] = [];

        if (status === 'refunded' || status === 'cancelled') {
          const affected = prev.commissions.filter(
            (c) => c.orderId === orderId && c.status !== 'reversed'
          );
          updatedCommissions = reverseOrderCommissions(prev.commissions, orderId);

          for (const comm of affected) {
            if (comm.status === 'approved') {
              updatedUsers = updatedUsers.map((u) => {
                if (u.id !== comm.beneficiaryId) return u;
                const updatedBal = applyProgramBalanceDelta(u, comm.source, -comm.amount);
                newWalletTxs.push({
                  id: `wt-rev-${Date.now()}-${comm.id}`,
                  userId: u.id,
                  type: 'reversal',
                  amount: -comm.amount,
                  description: `Commission reversed for ${status} order ${order.number}`,
                  referenceId: orderId,
                  balanceAfter: updatedBal.walletBalance,
                  createdAt: nowIso,
                });
                return {
                  ...u,
                  walletBalance: updatedBal.walletBalance,
                  programBalances: updatedBal.programBalances,
                };
              });
            }
          }

          // Reverse cashback if previously credited or pending
          if ((order.cashbackAmount ?? 0) > 0 && order.cashbackStatus !== 'reversed') {
            if (order.cashbackStatus === 'credited' && order.userId) {
              const cbAmount = order.cashbackAmount!;
              updatedUsers = updatedUsers.map((u) => {
                if (u.id !== order.userId) return u;
                const updatedBal = applyProgramBalanceDelta(u, 'cashback', -cbAmount);
                newWalletTxs.push({
                  id: `wt-cb-rev-${Date.now()}-${orderId}`,
                  userId: u.id,
                  type: 'reversal',
                  amount: -cbAmount,
                  description: `Cashback reversed for ${status} order ${order.number}`,
                  referenceId: orderId,
                  balanceAfter: updatedBal.walletBalance,
                  createdAt: nowIso,
                });
                return {
                  ...u,
                  walletBalance: updatedBal.walletBalance,
                  programBalances: updatedBal.programBalances,
                };
              });
            }
            nextCashbackStatus = 'reversed';
          }

          // Refund wallet balance used to pay for this order (once only)
          if ((order.walletAmountUsed ?? 0) > 0 && !order.walletRefunded && order.userId) {
            const refundAmount = order.walletAmountUsed!;
            updatedUsers = updatedUsers.map((u) => {
              if (u.id !== order.userId) return u;
              const refunded = refundCombinedWalletForOrder({
                user: u,
                refundAmount,
                breakdown: order.walletSourceBreakdown,
              });
              newWalletTxs.push({
                id: `wt-wlt-ref-${Date.now()}-${orderId}`,
                userId: u.id,
                type: 'credit',
                amount: refundAmount,
                description: `Wallet refund — ${status} order ${order.number}`,
                referenceId: orderId,
                balanceAfter: refunded.nextWalletBalance,
                createdAt: nowIso,
              });
              return {
                ...u,
                walletBalance: refunded.nextWalletBalance,
                programBalances: refunded.nextProgramBalances,
              };
            });
            nextWalletRefunded = true;
          }
        } else {
          // Credit pending cashback once payment/order progresses (e.g. wire confirmed)
          if (
            shouldCreditCashbackImmediately(status) &&
            (order.cashbackAmount ?? 0) > 0 &&
            order.cashbackStatus === 'pending' &&
            order.userId
          ) {
            const cbAmount = order.cashbackAmount!;
            updatedUsers = updatedUsers.map((u) => {
              if (u.id !== order.userId) return u;
              const updatedBal = applyProgramBalanceDelta(u, 'cashback', cbAmount);
              newWalletTxs.push({
                id: `wt-cb-app-${Date.now()}-${orderId}`,
                userId: u.id,
                type: 'credit',
                amount: cbAmount,
                description: `Cashback reward credited — Order ${order.number} (Order #${order.customerOrderSequence ?? 2})`,
                referenceId: orderId,
                balanceAfter: updatedBal.walletBalance,
                createdAt: nowIso,
              });
              return {
                ...u,
                walletBalance: updatedBal.walletBalance,
                programBalances: updatedBal.programBalances,
              };
            });
            nextCashbackStatus = 'credited';
          }

          if (status === 'completed' || status === 'delivered') {
            const pendingForOrder = prev.commissions.filter(
              (c) => c.orderId === orderId && c.status === 'pending'
            );
            updatedCommissions = prev.commissions.map((c) =>
              c.orderId === orderId && c.status === 'pending'
                ? { ...c, status: 'approved', approvedAt: nowIso }
                : c
            );

            for (const comm of pendingForOrder) {
              updatedUsers = updatedUsers.map((u) => {
                if (u.id !== comm.beneficiaryId) return u;
                const updatedBal = applyProgramBalanceDelta(u, comm.source, comm.amount);
                newWalletTxs.push({
                  id: `wt-app-${Date.now()}-${comm.id}`,
                  userId: u.id,
                  type: 'credit',
                  amount: comm.amount,
                  description: `${comm.source === 'affiliate' ? 'Affiliate' : `Referral Tier ${comm.level}`} commission approved (${order.number})`,
                  referenceId: orderId,
                  balanceAfter: updatedBal.walletBalance,
                  createdAt: nowIso,
                });
                return {
                  ...u,
                  walletBalance: updatedBal.walletBalance,
                  programBalances: updatedBal.programBalances,
                };
              });
            }
          }
        }

        const updatedOrders = prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status,
                paymentStatus: nextPaymentStatus,
                cashbackStatus: nextCashbackStatus,
                walletRefunded: nextWalletRefunded,
                notes: note
                  ? [
                      ...o.notes,
                      {
                        id: `note-${Date.now()}`,
                        author: currentUser?.name ?? 'Admin',
                        text: note,
                        createdAt: nowIso,
                      },
                    ]
                  : o.notes,
              }
            : o
        );

        return {
          ...prev,
          orders: updatedOrders,
          commissions: updatedCommissions,
          users: updatedUsers,
          walletTransactions: [...newWalletTxs, ...prev.walletTransactions],
        };
      });
      void apiFetch(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          ...(note?.trim() ? { note: note.trim() } : {}),
        }),
      })
        .then(() => refreshFromDatabase())
        .catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to update order status: ${err.message}` : 'Failed to update order status',
            'error'
          );
          void refreshFromDatabase();
        });
      showToast(`Order status updated to ${status.replace('_', ' ')}`);
    },
    [currentUser, showToast, refreshFromDatabase]
  );

  const addOrderNote = useCallback(
    (orderId: string, text: string) => {
      if (!text.trim()) return;
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                notes: [
                  ...o.notes,
                  {
                    id: `note-${Date.now()}`,
                    author: currentUser?.name ?? 'Admin',
                    text: text.trim(),
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : o
        ),
      }));
      void apiFetch(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/notes`, {
        method: 'POST',
        body: JSON.stringify({ text: text.trim() }),
      }).catch((err: unknown) => {
        showToast(
          err instanceof Error ? `Failed to save order note: ${err.message}` : 'Failed to save order note',
          'error'
        );
      });
      showToast('Note added to order');
    },
    [currentUser, showToast]
  );

  const toProductApiPayload = (p: Omit<Product, 'id' | 'createdAt'> & { id?: string }) => ({
    productType: p.productType === 'variable' ? 'variable' : 'simple',
    title: p.title,
    slug: p.slug || undefined,
    shortDescription: p.shortDescription ?? '',
    longDescription: p.longDescription ?? '',
    sku: p.sku,
    regularPrice: Number(p.regularPrice) || 0,
    salePrice: p.salePrice != null ? Number(p.salePrice) : null,
    wholesalePrice: p.wholesalePrice != null ? Number(p.wholesalePrice) : null,
    wholesaleMinQty: p.wholesaleMinQty != null ? Math.max(1, Math.floor(Number(p.wholesaleMinQty))) : null,
    stockQty: Math.max(0, Math.floor(Number(p.stockQty) || 0)),
    lowStockThreshold: Math.max(0, Math.floor(Number(p.lowStockThreshold) || 3)),
    featuredImage: p.featuredImage ?? '',
    galleryImages: Array.isArray(p.galleryImages) ? p.galleryImages : [],
    tags: Array.isArray(p.tags) ? p.tags : [],
    weightKg: Number(p.weightKg) || 0,
    dimensions: p.dimensions ?? '',
    status: p.status ?? 'published',
    affiliateCommissionOverride:
      p.affiliateCommissionOverride != null ? Number(p.affiliateCommissionOverride) : null,
    affiliateCommissionType: p.affiliateCommissionType ?? 'percentage',
    mlmExcluded: Boolean(p.mlmExcluded),
    featured: Boolean(p.featured),
    categoryIds:
      Array.isArray(p.categoryIds) && p.categoryIds.length > 0
        ? p.categoryIds
        : [DEFAULT_CATEGORY_ID],
    ...(Array.isArray(p.attributes)
      ? {
          attributes: p.attributes.map((a) => ({
            name: a.name,
            values: a.values,
            usedForVariations: a.usedForVariations ?? true,
            displayType: a.displayType ?? 'select',
            ...(a.swatches ? { swatches: a.swatches } : {}),
          })),
        }
      : {}),
    ...(Array.isArray(p.variations)
      ? {
          variations: p.variations.map((v) => ({
            sku: v.sku,
            attributes: v.attributes,
            regularPrice: Number(v.regularPrice) || 0,
            salePrice: v.salePrice != null ? Number(v.salePrice) : null,
            wholesalePrice: v.wholesalePrice != null ? Number(v.wholesalePrice) : null,
            stockQty: Math.max(0, Math.floor(Number(v.stockQty) || 0)),
            image: v.image ?? null,
            enabled: v.enabled !== false,
          })),
        }
      : {}),
  });

  // Catalog CRUD (persisted to NestJS + PostgreSQL)
  const saveProduct = useCallback(
    (productInput: Omit<Product, 'id' | 'createdAt'> & { id?: string }) => {
      const nowIso = new Date().toISOString();
      const safeCategoryIds =
        productInput.categoryIds.length > 0 ? productInput.categoryIds : [DEFAULT_CATEGORY_ID];
      const normalizedInput = normalizeProductSummaryFields({
        ...productInput,
        categoryIds: safeCategoryIds,
      });
      const isEdit = Boolean(productInput.id);
      const optimisticId = productInput.id ?? `prod-${Date.now()}`;
      let saved: Product = {
        ...normalizedInput,
        id: optimisticId,
        createdAt: nowIso,
      };
      setState((prev) => {
        if (isEdit && productInput.id) {
          const existing = prev.products.find((p) => p.id === productInput.id);
          saved = {
            ...normalizedInput,
            id: productInput.id,
            createdAt: existing?.createdAt ?? nowIso,
          };
          return {
            ...prev,
            products: prev.products.map((p) => (p.id === saved.id ? saved : p)),
          };
        }
        return {
          ...prev,
          products: [saved, ...prev.products],
        };
      });

      const apiPayload = toProductApiPayload(normalizedInput);
      const req = isEdit && productInput.id
        ? apiFetch<{ id: string }>(`/api/v1/admin/products/${encodeURIComponent(productInput.id)}`, {
            method: 'PATCH',
            body: JSON.stringify(apiPayload),
          })
        : apiFetch<{ id: string }>('/api/v1/admin/products', {
            method: 'POST',
            body: JSON.stringify(apiPayload),
          });

      void req
        .then((created) => {
          if (!isEdit && created?.id) {
            setState((prev) => ({
              ...prev,
              products: prev.products.map((p) =>
                p.id === optimisticId ? { ...p, id: created.id } : p
              ),
            }));
          }
          void refreshFromDatabase();
        })
        .catch((err: unknown) => {
          showToast(
            err instanceof Error
              ? `Failed to save product to database: ${err.message}`
              : 'Failed to save product to database',
            'error'
          );
          void refreshFromDatabase();
        });

      showToast(isEdit ? 'Product updated' : 'Product published');
      return saved;
    },
    [showToast, refreshFromDatabase]
  );

  const importProducts = useCallback(
    (
      productsToUpsert: Product[],
      summary?: { createdCount: number; updatedCount: number; variationsAttached?: number }
    ) => {
      const existingIdsNow = new Set(state.products.map((p) => p.id));
      const computedUpdated = productsToUpsert.filter((p) => existingIdsNow.has(p.id)).length;
      const computedCreated = productsToUpsert.length - computedUpdated;
      const created = summary?.createdCount ?? computedCreated;
      const updated = summary?.updatedCount ?? computedUpdated;
      const variationsAttached = summary?.variationsAttached ?? 0;

      setState((prev) => {
        const existingById = new Map(prev.products.map((p) => [p.id, p]));
        const nextProducts = [...prev.products];
        const newlyAdded: Product[] = [];

        for (const incoming of productsToUpsert) {
          const normalized = normalizeProductSummaryFields({
            ...incoming,
            categoryIds:
              incoming.categoryIds.length > 0 ? incoming.categoryIds : [DEFAULT_CATEGORY_ID],
          });
          if (existingById.has(normalized.id)) {
            const idx = nextProducts.findIndex((p) => p.id === normalized.id);
            if (idx >= 0) {
              nextProducts[idx] = normalized;
            }
          } else {
            newlyAdded.push(normalized);
          }
        }

        return {
          ...prev,
          products: [...newlyAdded, ...nextProducts],
        };
      });

      const varSuffix =
        variationsAttached > 0
          ? ` (${variationsAttached} ${variationsAttached === 1 ? 'variation' : 'variations'} linked)`
          : '';
      showToast(`CSV import complete: ${created} created, ${updated} updated${varSuffix}`);
      return { created, updated };
    },
    [state.products, showToast]
  );

  const deleteProduct = useCallback(
    (productId: string) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== productId),
      }));
      void apiFetch(`/api/v1/admin/products/${encodeURIComponent(productId)}`, {
        method: 'DELETE',
      })
        .then(() => refreshFromDatabase())
        .catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to delete product: ${err.message}` : 'Failed to delete product',
            'error'
          );
          void refreshFromDatabase();
        });
      showToast('Product deleted', 'info');
    },
    [showToast, refreshFromDatabase]
  );

  const duplicateProduct = useCallback(
    (productId: string) => {
      const orig = state.products.find((p) => p.id === productId);
      if (!orig) return;
      const suffix = Math.floor(Math.random() * 900 + 100);
      const copy: Product = {
        ...orig,
        id: `prod-${Date.now()}`,
        title: `${orig.title} (Copy)`,
        slug: `${orig.slug}-copy-${suffix}`,
        sku: `${orig.sku}-CPY-${suffix}`,
        status: 'draft',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, products: [copy, ...prev.products] }));
      void apiFetch('/api/v1/admin/products', {
        method: 'POST',
        body: JSON.stringify(toProductApiPayload(copy)),
      })
        .then(() => refreshFromDatabase())
        .catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to duplicate product: ${err.message}` : 'Failed to duplicate product',
            'error'
          );
          void refreshFromDatabase();
        });
      showToast('Product duplicated as draft');
    },
    [state.products, showToast, refreshFromDatabase]
  );

  const saveCategory = useCallback(
    (catInput: Omit<Category, 'id'> & { id?: string }) => {
      const cleanedImage = catInput.featuredImage?.trim() || undefined;
      const cleanedSeo = sanitizeCategorySeo({
        metaTitle: catInput.metaTitle,
        metaDescription: catInput.metaDescription,
      });
      setState((prev) => {
        if (catInput.id) {
          return {
            ...prev,
            categories: prev.categories.map((c) => {
              if (c.id !== catInput.id) return c;
              const isSystemDefault = c.id === DEFAULT_CATEGORY_ID || c.isDefault === true;
              return {
                ...catInput,
                id: catInput.id,
                featuredImage: cleanedImage,
                metaTitle: cleanedSeo.metaTitle,
                metaDescription: cleanedSeo.metaDescription,
                parentId: isSystemDefault ? null : catInput.parentId,
                isDefault: isSystemDefault ? true : catInput.isDefault,
              };
            }),
          };
        }
        return {
          ...prev,
          categories: [
            ...prev.categories,
            {
              ...catInput,
              featuredImage: cleanedImage,
              metaTitle: cleanedSeo.metaTitle,
              metaDescription: cleanedSeo.metaDescription,
              id: `cat-${Date.now()}`,
            },
          ],
        };
      });
      const catPayload = {
        name: catInput.name,
        slug: catInput.slug || undefined,
        parentId: catInput.parentId ?? null,
        description: catInput.description ?? '',
        featuredImage: cleanedImage ?? null,
        metaTitle: cleanedSeo.metaTitle ?? null,
        metaDescription: cleanedSeo.metaDescription ?? null,
        sortOrder: Math.max(0, Math.floor(Number(catInput.sortOrder) || 0)),
        visible: catInput.visible !== false,
      };
      const catReq = catInput.id
        ? apiFetch(`/api/v1/admin/categories/${encodeURIComponent(catInput.id)}`, {
            method: 'PATCH',
            body: JSON.stringify(catPayload),
          })
        : apiFetch('/api/v1/admin/categories', {
            method: 'POST',
            body: JSON.stringify(catPayload),
          });
      void catReq
        .then(() => refreshFromDatabase())
        .catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to save category: ${err.message}` : 'Failed to save category',
            'error'
          );
          void refreshFromDatabase();
        });
      showToast(catInput.id ? 'Category updated' : 'Category created');
    },
    [showToast, refreshFromDatabase]
  );

  const deleteCategory = useCallback(
    (categoryId: string, reassignToId?: string) => {
      const outcome = deleteCategoryWithFallback(state.categories, state.products, categoryId);
      if (!outcome.deleted) {
        showToast('Default category cannot be deleted', 'error');
        return;
      }

      setState((prev) => {
        const res = deleteCategoryWithFallback(prev.categories, prev.products, categoryId);
        if (!res.deleted) return prev;
        if (reassignToId && reassignToId !== DEFAULT_CATEGORY_ID) {
          const exists = res.categories.some((c) => c.id === reassignToId);
          if (exists) {
            const affectedIds = new Set(
              prev.products.filter((p) => p.categoryIds.includes(categoryId)).map((p) => p.id)
            );
            return {
              ...prev,
              categories: res.categories,
              products: res.products.map((p) =>
                affectedIds.has(p.id) ? { ...p, categoryIds: [reassignToId] } : p
              ),
            };
          }
        }
        return {
          ...prev,
          categories: res.categories,
          products: res.products,
        };
      });

      void apiFetch(`/api/v1/admin/categories/${encodeURIComponent(categoryId)}`, {
        method: 'DELETE',
      })
        .then(() => refreshFromDatabase())
        .catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to delete category: ${err.message}` : 'Failed to delete category',
            'error'
          );
          void refreshFromDatabase();
        });

      if (outcome.reassignedCount > 0) {
        showToast(
          `Category removed · ${outcome.reassignedCount} ${
            outcome.reassignedCount === 1 ? 'product' : 'products'
          } moved to Default`,
          'info'
        );
      } else {
        showToast('Category removed', 'info');
      }
    },
    [state.categories, state.products, showToast, refreshFromDatabase]
  );

  // Customers CRUD
  const saveCustomer = useCallback(
    (input: SaveCustomerInput) => {
      const result = saveCustomerRecord({
        input,
        actor: currentUser,
        users: state.users,
      });
      if (!result.ok) {
        showToast(result.error, 'error');
        return { ok: false, error: result.error };
      }

      const optimisticId = result.user.id;
      setState((prev) => ({
        ...prev,
        users: result.users,
        walletTransactions: result.walletTransaction
          ? [result.walletTransaction, ...prev.walletTransactions]
          : prev.walletTransactions,
      }));

      if (result.isNew) {
        void apiFetch<{ id: string; referralCode?: string; createdAt?: string }>(
          '/api/v1/admin/customers',
          {
            method: 'POST',
            body: JSON.stringify({
              name: result.user.name,
              email: result.user.email,
              phone: result.user.phone || undefined,
              password:
                input.password && input.password.trim().length >= 6
                  ? input.password.trim()
                  : 'password123',
              role: result.user.role,
              status: result.user.status,
              referralCode: result.user.referralCode || undefined,
              sponsorId: result.user.sponsorId ?? null,
              affiliateStatus: result.user.affiliateStatus,
              affiliateCommissionOverride:
                result.user.affiliateCommissionOverride ?? null,
              affiliateCommissionType: result.user.affiliateCommissionType,
            }),
          }
        )
          .then((created) => {
            if (created?.id) {
              setState((prev) => ({
                ...prev,
                users: prev.users.map((u) =>
                  u.id === optimisticId
                    ? {
                        ...u,
                        id: created.id,
                        referralCode: created.referralCode ?? u.referralCode,
                        createdAt: created.createdAt ?? u.createdAt,
                      }
                    : u
                ),
              }));
            }
          })
          .catch((err: unknown) => {
            showToast(
              err instanceof Error
                ? `Failed to save customer to database: ${err.message}`
                : 'Failed to save customer to database',
              'error'
            );
            setState((prev) => ({
              ...prev,
              users: prev.users.filter((u) => u.id !== optimisticId),
            }));
          });
      } else if (input.id) {
        void apiFetch(`/api/v1/admin/customers/${encodeURIComponent(input.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: result.user.name,
            email: result.user.email,
            phone: result.user.phone || undefined,
            ...(input.password && input.password.trim().length >= 6
              ? { password: input.password.trim() }
              : {}),
            role: result.user.role,
            status: result.user.status,
            sponsorId: result.user.sponsorId ?? null,
            affiliateStatus: result.user.affiliateStatus,
            affiliateCommissionOverride:
              result.user.affiliateCommissionOverride ?? null,
            affiliateCommissionType: result.user.affiliateCommissionType,
          }),
        }).catch((err: unknown) => {
          showToast(
            err instanceof Error
              ? `Failed to update customer in database: ${err.message}`
              : 'Failed to update customer in database',
            'error'
          );
        });
      }

      showToast(
        result.isNew
          ? `Customer "${result.user.name}" created`
          : `Customer "${result.user.name}" updated`
      );
      return { ok: true, user: result.user };
    },
    [currentUser, state.users, showToast]
  );

  const toggleCustomerStatus = useCallback(
    (userId: string) => {
      const result = toggleCustomerStatusRecord({
        targetId: userId,
        actor: currentUser,
        users: state.users,
      });
      if (!result.ok) {
        showToast(result.error, 'error');
        return { ok: false, error: result.error };
      }

      setState((prev) => ({
        ...prev,
        users: result.users,
      }));
      void apiFetch(`/api/v1/admin/customers/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: result.updatedUser.status }),
      }).catch((err: unknown) => {
        showToast(
          err instanceof Error ? err.message : 'Failed to update customer status',
          'error'
        );
      });
      showToast(
        result.updatedUser.status === 'suspended'
          ? `${result.updatedUser.name} suspended`
          : `${result.updatedUser.name} reactivated`,
        'info'
      );
      return { ok: true };
    },
    [currentUser, state.users, showToast]
  );

  const deleteCustomer = useCallback(
    (userId: string) => {
      const result = deleteCustomerSafely({
        targetId: userId,
        actor: currentUser,
        users: state.users,
      });
      if (!result.ok) {
        showToast(result.error, 'error');
        return { ok: false, error: result.error };
      }

      setState((prev) => ({
        ...prev,
        users: result.users,
      }));
      void apiFetch(`/api/v1/admin/customers/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      }).catch((err: unknown) => {
        showToast(
          err instanceof Error ? err.message : 'Failed to delete customer from database',
          'error'
        );
      });
      showToast(
        result.relinkedDownlineCount > 0
          ? `Removed ${result.deletedUser.name} · ${result.relinkedDownlineCount} downline re-linked`
          : `Removed ${result.deletedUser.name}`,
        'info'
      );
      return { ok: true };
    },
    [currentUser, state.users, showToast]
  );

  // Affiliate Actions
  const joinAffiliateProgram = useCallback(() => {
    if (!currentUser) return;
    const nextStatus: AffiliateStatus = state.settings.affiliateAutoApprove ? 'approved' : 'approved';
    // In prototype mode, immediately approve so customer can test link generator right away unless pending requested
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, affiliateStatus: nextStatus } : u
      ),
    }));
    showToast('You are now an active Affiliate Partner');
  }, [currentUser, state.settings.affiliateAutoApprove, showToast]);

  const updateAffiliateStatus = useCallback(
    (userId: string, status: AffiliateStatus, overrideRate?: number) => {
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId
            ? {
                ...u,
                affiliateStatus: status,
                affiliateCommissionOverride:
                  overrideRate !== undefined ? overrideRate : u.affiliateCommissionOverride,
              }
            : u
        ),
      }));
      void apiFetch(`/api/v1/admin/customers/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          affiliateStatus: status,
          ...(overrideRate !== undefined ? { affiliateCommissionOverride: overrideRate } : {}),
        }),
      }).catch((err: unknown) => {
        showToast(
          err instanceof Error ? `Failed to update affiliate status: ${err.message}` : 'Failed to update affiliate status',
          'error'
        );
      });
      showToast(`Affiliate status updated to ${status}`);
    },
    [showToast]
  );

  const createAffiliateLink = useCallback(
    (params: { targetType: 'home' | 'category' | 'product'; targetId?: string }) => {
      if (!currentUser) return null;
      let url = `/?ref=${currentUser.referralCode}`;
      let targetLabel = 'Storefront Homepage';

      if (params.targetType === 'product' && params.targetId) {
        const prod = state.products.find((p) => p.id === params.targetId);
        if (prod) {
          url = `/product/${prod.slug}?ref=${currentUser.referralCode}`;
          targetLabel = prod.title;
        }
      } else if (params.targetType === 'category' && params.targetId) {
        const cat = state.categories.find((c) => c.id === params.targetId);
        if (cat) {
          url = `/shop?category=${cat.slug}&ref=${currentUser.referralCode}`;
          targetLabel = cat.name;
        }
      }

      const shortSlug = Math.random().toString(36).slice(2, 7);
      const newLink: AffiliateLink = {
        id: `link-${Date.now()}`,
        affiliateId: currentUser.id,
        targetType: params.targetType,
        targetId: params.targetId,
        targetLabel,
        url,
        shortCode: `r/${currentUser.referralCode.toLowerCase()}-${shortSlug}`,
        clicks: 0,
        uniqueVisitors: 0,
        conversions: 0,
        revenue: 0,
        commissionEarned: 0,
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        affiliateLinks: [newLink, ...prev.affiliateLinks],
      }));
      void apiFetch('/api/v1/affiliate/links', {
        method: 'POST',
        body: JSON.stringify({
          targetType: params.targetType,
          ...(params.targetId ? { targetId: params.targetId } : {}),
          targetLabel,
          url,
        }),
      })
        .then(() => refreshFromDatabase())
        .catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to save affiliate link: ${err.message}` : 'Failed to save affiliate link',
            'error'
          );
        });
      showToast('Tracking link generated');
      return newLink;
    },
    [currentUser, state.products, state.categories, showToast, refreshFromDatabase]
  );

  const simulateAffiliateClick = useCallback(
    (linkId: string) => {
      setState((prev) => ({
        ...prev,
        affiliateLinks: prev.affiliateLinks.map((l) =>
          l.id === linkId
            ? { ...l, clicks: l.clicks + 1, uniqueVisitors: l.uniqueVisitors + 1 }
            : l
        ),
      }));
      showToast('Recorded referral click');
    },
    [showToast]
  );

  // MLM Actions (persisted to NestJS + PostgreSQL)
  const saveMlmLevels = useCallback(
    (levels: MlmLevel[]) => {
      const normalized = levels
        .map((l, i) => ({ ...l, level: i + 1 }))
        .sort((a, b) => a.level - b.level);
      setState((prev) => ({ ...prev, mlmLevels: normalized }));
      void apiFetch('/api/v1/admin/mlm/levels', {
        method: 'PUT',
        body: JSON.stringify({
          levels: normalized.map((l) => ({
            level: l.level,
            type: l.type,
            value: Number(l.value) || 0,
            active: Boolean(l.active),
          })),
        }),
      }).catch((err: unknown) => {
        showToast(
          err instanceof Error ? `Failed to save referral tiers: ${err.message}` : 'Failed to save referral tiers',
          'error'
        );
      });
      showToast('Referral commission tiers saved');
    },
    [showToast]
  );

  // Payout Actions (each program calculates & withdraws strictly from its own independent balance)
  const requestPayout = useCallback(
    (params: {
      amount: number;
      method: PayoutMethod;
      accountDetails: string;
      source?: PayoutSource;
    }) => {
      if (!currentUser) return { ok: false, error: 'Please sign in first.' };

      const source: PayoutSource = params.source ?? 'affiliate';
      const balances = calculateCustomerPayoutBalances({
        user: currentUser,
        orders: state.orders,
        commissions: state.commissions,
        payoutRequests: state.payoutRequests,
        settings: state.settings,
      });

      const validation = validateProgramPayoutRequest({
        source,
        amount: params.amount,
        accountDetails: params.accountDetails,
        balances,
      });

      if (!validation.ok) {
        return { ok: false, error: validation.error };
      }

      const payoutAmount = validation.normalizedAmount;
      const sourceLabel =
        source === 'mlm'
          ? 'Referral payout'
          : source === 'cashback'
            ? 'Cashback payout'
            : 'Affiliate payout';
      const nowIso = new Date().toISOString();
      const newReq: PayoutRequest = {
        id: `pay-${Date.now()}`,
        userId: currentUser.id,
        userName: currentUser.name,
        source,
        amount: payoutAmount,
        method: params.method,
        accountDetails: params.accountDetails.trim(),
        status: 'pending',
        createdAt: nowIso,
      };

      const nextUserBal = applyProgramBalanceDelta(currentUser, source, -payoutAmount);
      const tx: WalletTransaction = {
        id: `wt-pay-${Date.now()}`,
        userId: currentUser.id,
        type: 'payout',
        amount: -payoutAmount,
        description: `${sourceLabel} requested via ${formatPayoutMethodLabel(params.method)}`,
        referenceId: newReq.id,
        balanceAfter: nextUserBal.walletBalance,
        createdAt: nowIso,
      };

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                walletBalance: nextUserBal.walletBalance,
                programBalances: nextUserBal.programBalances,
              }
            : u
        ),
        payoutRequests: [newReq, ...prev.payoutRequests],
        walletTransactions: [tx, ...prev.walletTransactions],
      }));

      void apiFetch('/api/v1/payouts', {
        method: 'POST',
        body: JSON.stringify({
          source,
          amount: payoutAmount,
          method: params.method,
          accountDetails: params.accountDetails.trim(),
        }),
      })
        .then(() => refreshFromDatabase())
        .catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to submit payout: ${err.message}` : 'Failed to submit payout',
            'error'
          );
          void refreshFromDatabase();
        });

      showToast(`${sourceLabel} request submitted`);
      return { ok: true };
    },
    [
      currentUser,
      state.orders,
      state.commissions,
      state.payoutRequests,
      state.settings,
      showToast,
      refreshFromDatabase,
    ]
  );

  const updatePayoutStatus = useCallback(
    (payoutId: string, status: PayoutStatus) => {
      setState((prev) => {
        const res = applyPayoutStatusTransition({
          payoutId,
          nextStatus: status,
          users: prev.users,
          payoutRequests: prev.payoutRequests,
          walletTransactions: prev.walletTransactions,
        });
        if (!res.changed) return prev;
        return {
          ...prev,
          users: res.users,
          payoutRequests: res.payoutRequests,
          walletTransactions: res.walletTransactions,
        };
      });

      void apiFetch(`/api/v1/admin/payouts/${encodeURIComponent(payoutId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
        .then(() => refreshFromDatabase())
        .catch((err: unknown) => {
          showToast(
            err instanceof Error ? `Failed to update payout: ${err.message}` : 'Failed to update payout',
            'error'
          );
          void refreshFromDatabase();
        });

      const label = formatPayoutStatusLabel(status);
      showToast(
        isDeclinedPayoutStatus(status)
          ? `Payout ${label.toLowerCase()} — funds returned to wallet`
          : `Payout marked as ${label}`,
        isDeclinedPayoutStatus(status) ? 'info' : 'success'
      );
    },
    [showToast, refreshFromDatabase]
  );

  const updatePayoutPreference = useCallback(
    (userId: string, preference: PayoutPreference) => {
      const validation = validatePayoutPreference(preference);
      if (!validation.ok) {
        showToast(validation.error, 'error');
        return { ok: false, error: validation.error };
      }

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, payoutPreference: validation.normalized } : u
        ),
      }));
      const pref = validation.normalized;
      void apiFetch('/api/v1/users/me/payout-preference', {
        method: 'PUT',
        body: JSON.stringify({
          method: pref.method,
          ...(pref.paypalEmail ? { paypalEmail: pref.paypalEmail } : {}),
          ...(pref.bankName ? { bankName: pref.bankName } : {}),
          ...(pref.accountHolder ? { accountHolder: pref.accountHolder } : {}),
          ...(pref.ibanOrRib ? { ibanOrRib: pref.ibanOrRib } : {}),
          ...(pref.swiftCode ? { swiftCode: pref.swiftCode } : {}),
          ...(pref.customMethodName ? { customMethodName: pref.customMethodName } : {}),
          ...(pref.customDetails ? { customDetails: pref.customDetails } : {}),
        }),
      }).catch((err: unknown) => {
        showToast(
          err instanceof Error ? `Failed to save payout preference: ${err.message}` : 'Failed to save payout preference',
          'error'
        );
      });
      showToast(`Preferred payout method saved (${formatPayoutMethodLabel(validation.normalized.method)})`);
      return { ok: true };
    },
    [showToast]
  );

  // CMS & Settings (persisted directly to PostgreSQL via NestJS API)
  const saveSlides = useCallback(
    (slides: HeroSlide[]) => {
      setState((prev) => ({ ...prev, slides }));
      void apiFetch('/api/v1/admin/cms/slides', {
        method: 'PUT',
        body: JSON.stringify({
          slides: slides.map((s, idx) => ({
            id: s.id,
            title: s.title,
            subtitle: s.subtitle,
            buttonText: s.buttonText,
            buttonLink: s.buttonLink,
            image: s.image,
            active: s.active,
            sortOrder: s.order ?? idx + 1,
          })),
        }),
      })
        .then(() => {
          showToast('Homepage slides saved to database');
          void refreshFromDatabase();
        })
        .catch((err: unknown) => {
          showToast(err instanceof Error ? err.message : 'Failed to save slides', 'error');
        });
    },
    [showToast, refreshFromDatabase]
  );

  const saveHomepageBlocks = useCallback(
    (homepageBlocks: HomepageBlock[]) => {
      setState((prev) => ({ ...prev, homepageBlocks }));
      void apiFetch('/api/v1/admin/cms/blocks', {
        method: 'PUT',
        body: JSON.stringify({
          blocks: homepageBlocks.map((b, idx) => ({
            id: b.id,
            type: b.type,
            title: b.title,
            subtitle: b.subtitle ?? '',
            active: b.active,
            sortOrder: b.order ?? idx + 1,
            itemCount: b.itemCount ?? 6,
            categoryId: b.categoryId ?? null,
            categoryIds: b.categoryIds,
            ctaLabel: b.ctaLabel ?? null,
            ctaHref: b.ctaHref ?? null,
            flashEndsAt: b.flashEndsAt ?? null,
            flashBadgeText: b.flashBadgeText ?? null,
            flashProductIds: b.flashProductIds,
            displayMode: b.displayMode ?? null,
            columns: b.columns ?? null,
            accentColor: b.accentColor ?? null,
            backgroundColor: b.backgroundColor ?? null,
            cardStyle: b.cardStyle ?? null,
            showStockBar: b.showStockBar ?? null,
            showBuyNow: b.showBuyNow ?? null,
          })),
        }),
      })
        .then(() => {
          showToast('Homepage layout & sections saved to database');
          void refreshFromDatabase();
        })
        .catch((err: unknown) => {
          showToast(err instanceof Error ? err.message : 'Failed to save homepage sections', 'error');
        });
    },
    [showToast, refreshFromDatabase]
  );

  const saveStorefrontTheme = useCallback(
    (theme: StorefrontThemeConfig) => {
      const normalized = mergeStorefrontTheme(theme);
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, storefrontTheme: normalized },
      }));
      void apiFetch('/api/v1/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ storefrontTheme: normalized }),
      })
        .then(() => {
          showToast('Storefront appearance & card design saved to database');
          void refreshFromDatabase();
        })
        .catch((err: unknown) => {
          showToast(err instanceof Error ? err.message : 'Failed to save storefront theme', 'error');
        });
    },
    [showToast, refreshFromDatabase]
  );

  const saveShopMegaMenu = useCallback(
    (config: ShopMegaMenuConfig) => {
      const normalized = mergeShopMegaMenuConfig(config);
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, shopMegaMenu: normalized },
      }));
      void apiFetch('/api/v1/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ shopMegaMenu: normalized }),
      })
        .then(() => {
          showToast('Shop mega menu configuration saved to database');
          void refreshFromDatabase();
        })
        .catch((err: unknown) => {
          showToast(err instanceof Error ? err.message : 'Failed to save mega menu', 'error');
        });
    },
    [showToast, refreshFromDatabase]
  );

  const savePage = useCallback(
    (page: CmsPage) => {
      setState((prev) => ({
        ...prev,
        pages: prev.pages.map((p) =>
          p.id === page.id ? { ...page, updatedAt: new Date().toISOString() } : p
        ),
      }));
      void apiFetch('/api/v1/admin/cms/pages', {
        method: 'PUT',
        body: JSON.stringify({
          slug: page.slug,
          title: page.title,
          excerpt: page.excerpt,
          content: page.content,
        }),
      })
        .then(() => {
          showToast('Page content saved to database');
          void refreshFromDatabase();
        })
        .catch((err: unknown) => {
          showToast(err instanceof Error ? err.message : 'Failed to save page content', 'error');
        });
    },
    [showToast, refreshFromDatabase]
  );

  const submitContactMessage = useCallback(
    (msg: Omit<ContactMessage, 'id' | 'status' | 'createdAt'>) => {
      const entry: ContactMessage = {
        ...msg,
        id: `msg-${Date.now()}`,
        status: 'new',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, contactMessages: [entry, ...prev.contactMessages] }));
      void apiFetch('/api/v1/cms/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: msg.name,
          email: msg.email,
          subject: msg.subject,
          message: msg.message,
        }),
      }).catch(() => {});
      showToast('Message sent to ecoblueher team');
    },
    [showToast]
  );

  const markContactMessageStatus = useCallback((id: string, status: ContactMessage['status']) => {
    setState((prev) => ({
      ...prev,
      contactMessages: prev.contactMessages.map((m) => (m.id === id ? { ...m, status } : m)),
    }));
    void apiFetch(`/api/v1/admin/cms/contact-messages/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }).catch(() => {});
  }, []);

  const updatePaymentGateway = useCallback(
    (gateway: PaymentGatewayConfig) => {
      setState((prev) => ({
        ...prev,
        paymentGateways: prev.paymentGateways.map((g) => (g.id === gateway.id ? gateway : g)),
      }));
      void apiFetch(`/api/v1/admin/payment-gateways/${encodeURIComponent(gateway.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: gateway.title,
          description: gateway.description,
          enabled: gateway.enabled,
          fee: Number(gateway.fee) || 0,
          sandboxMode: Boolean(gateway.sandboxMode),
          minAmount: Number(gateway.minAmount) || 0,
          maxAmount: Number(gateway.maxAmount) || 0,
          ...(gateway.details !== undefined ? { details: gateway.details } : {}),
          ...(gateway.publicKey !== undefined ? { publicKey: gateway.publicKey } : {}),
        }),
      }).catch((err: unknown) => {
        showToast(
          err instanceof Error ? `Failed to save gateway: ${err.message}` : 'Failed to save gateway',
          'error'
        );
      });
      showToast(`${gateway.title} settings saved`);
    },
    [showToast]
  );

  const updateSettings = useCallback(
    (updates: Partial<StoreSettings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...updates },
      }));
      if (updates.currency) {
        setCurrencyState(updates.currency);
        try {
          localStorage.setItem(STORAGE_KEY_CURRENCY, updates.currency);
        } catch {
          // Ignore storage errors
        }
      }

      // Persist supported settings fields directly to NestJS + PostgreSQL
      const allowedKeys = [
        'storeName',
        'currency',
        'vatRate',
        'flatShippingFee',
        'freeShippingThreshold',
        'freeShippingByQtyEnabled',
        'freeShippingMinQty',
        'wholesaleMinOrderQty',
        'guestCheckoutEnabled',
        'maxImageUploadSizeMb',
        'affiliateEnabled',
        'affiliateCookieDays',
        'affiliateAttributionModel',
        'affiliateBlockSelfReferral',
        'affiliateDefaultRate',
        'affiliateDefaultCommissionType',
        'affiliateHoldDays',
        'affiliateMinPayout',
        'affiliateAutoApprove',
        'mlmEnabled',
        'mlmMinOrderAmount',
        'programPolicy',
        'cashbackEnabled',
        'cashbackType',
        'cashbackValue',
        'storefrontTheme',
        'shopMegaMenu',
      ] as const;
      const payload: Record<string, unknown> = {};
      for (const k of allowedKeys) {
        if (updates[k] !== undefined) {
          payload[k] = updates[k];
        }
      }
      if (Object.keys(payload).length > 0) {
        void apiFetch('/api/v1/admin/settings', {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }).catch((err: unknown) => {
          showToast(
            err instanceof Error
              ? `Failed to save settings to database: ${err.message}`
              : 'Failed to save settings to database',
            'error'
          );
        });
      }

      showToast('Settings saved');
    },
    [showToast]
  );

  const resetPrototypeData = useCallback(() => {
    const fresh = getInitialPersistedState();
    setState(fresh);
    setCart([]);
    setWholesaleCart([]);
    setAttribution(null);
    setCurrencyState('MAD');
    localStorage.removeItem(STORAGE_KEY_STATE);
    localStorage.removeItem(STORAGE_KEY_CART);
    localStorage.removeItem(STORAGE_KEY_WHOLESALE_CART);
    localStorage.removeItem(STORAGE_KEY_AFFILIATE);
    localStorage.removeItem(STORAGE_KEY_CURRENCY);
    showToast('Prototype data reset to defaults', 'info');
  }, [showToast]);

  return (
    <AppContext.Provider
      value={{
        hydrated,
        state,
        currentUser,
        cart,
        cartOpen,
        setCartOpen,
        wholesaleCart,
        attribution,
        currency,
        setCurrency,
        exchangeRates,
        exchangeRatesLoading,
        refreshExchangeRates,
        darkMode,
        toggleDarkMode,
        toast,
        showToast,
        login,
        loginAsDemoUser,
        syncAuthenticatedUser,
        register,
        logout,
        updateProfile,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        addToWholesaleCart,
        updateWholesaleCartQty,
        removeFromWholesaleCart,
        clearWholesaleCart,
        placeWholesaleOrder,
        captureReferralCode,
        placeOrder,
        createAdminOrder,
        updateAdminOrder,
        updateOrderStatus,
        addOrderNote,
        saveProduct,
        importProducts,
        deleteProduct,
        duplicateProduct,
        saveCategory,
        deleteCategory,
        saveCustomer,
        toggleCustomerStatus,
        deleteCustomer,
        joinAffiliateProgram,
        updateAffiliateStatus,
        createAffiliateLink,
        simulateAffiliateClick,
        saveMlmLevels,
        requestPayout,
        updatePayoutStatus,
        updatePayoutPreference,
        saveSlides,
        saveHomepageBlocks,
        saveStorefrontTheme,
        saveShopMegaMenu,
        savePage,
        submitContactMessage,
        markContactMessageStatus,
        updatePaymentGateway,
        updateSettings,
        resetPrototypeData,
      }}
    >
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 text-sm font-medium rounded-lg shadow-lg border transition-all ${
            toast.type === 'error'
              ? 'bg-red-950 text-red-50 border-red-800'
              : toast.type === 'info'
                ? 'bg-slate-900 text-slate-50 border-slate-700'
                : 'bg-teal-900 text-teal-50 border-teal-700'
          }`}
        >
          {toast.message}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
