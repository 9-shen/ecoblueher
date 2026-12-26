import type {
  DashboardThemeConfig,
  HomepageBlock,
  StorefrontCardRadius,
  StorefrontCardStyle,
  StorefrontColumns,
  StorefrontDisplayMode,
  StorefrontImageAspect,
  StorefrontThemeConfig,
} from './types';

export interface StorefrontColorPreset {
  id: string;
  label: string;
  hex: string;
}

export const STOREFRONT_COLOR_PRESETS: StorefrontColorPreset[] = [
  { id: 'emerald', label: 'Emerald Green', hex: '#059669' },
  { id: 'forest', label: 'Forest Green', hex: '#047857' },
  { id: 'jade', label: 'Fresh Jade', hex: '#10B981' },
  { id: 'pine', label: 'Deep Pine', hex: '#065F46' },
  { id: 'olive', label: 'Botanical Olive', hex: '#4D7C0F' },
  { id: 'teal', label: 'Atlas Teal', hex: '#0F766E' },
];

export interface SectionBackgroundPreset {
  id: string;
  label: string;
  value: string;
}

export const SECTION_BACKGROUND_PRESETS: SectionBackgroundPreset[] = [
  { id: 'transparent', label: 'Default Page', value: 'transparent' },
  { id: 'white', label: 'Crisp White', value: '#ffffff' },
  { id: 'mint', label: 'Soft Mint', value: '#ecfdf5' },
  { id: 'slate', label: 'Light Stone', value: '#f8fafc' },
  { id: 'sage', label: 'Warm Sage', value: '#f0fdf4' },
];

export const DEFAULT_DASHBOARD_THEME: DashboardThemeConfig = {
  sidebarBg: '#ffffff',
  sidebarActiveBg: '#0f766e',
  sidebarActiveText: '#ffffff',
  sidebarHoverBg: '#f0fdfa',
  sidebarHoverText: '#0f766e',
  buttonBg: '#047857',
  buttonHoverBg: '#065f46',
  linkColor: '#0f766e',
  linkHoverColor: '#115e59',
  accentSoftBg: '#ecfdf5',
};

export interface DashboardThemePreset {
  id: string;
  label: string;
  theme: DashboardThemeConfig;
}

export const DASHBOARD_THEME_PRESETS: DashboardThemePreset[] = [
  {
    id: 'emerald',
    label: 'EcoBlueHer Emerald',
    theme: { ...DEFAULT_DASHBOARD_THEME },
  },
  {
    id: 'cobalt',
    label: 'Atlas Cobalt',
    theme: {
      sidebarBg: '#ffffff',
      sidebarActiveBg: '#1d4ed8',
      sidebarActiveText: '#ffffff',
      sidebarHoverBg: '#eff6ff',
      sidebarHoverText: '#1d4ed8',
      buttonBg: '#2563eb',
      buttonHoverBg: '#1e40af',
      linkColor: '#1d4ed8',
      linkHoverColor: '#1e3a8a',
      accentSoftBg: '#eff6ff',
    },
  },
  {
    id: 'terracotta',
    label: 'Marrakech Terracotta',
    theme: {
      sidebarBg: '#ffffff',
      sidebarActiveBg: '#b45309',
      sidebarActiveText: '#ffffff',
      sidebarHoverBg: '#fff7ed',
      sidebarHoverText: '#9a3412',
      buttonBg: '#c2410c',
      buttonHoverBg: '#9a3412',
      linkColor: '#b45309',
      linkHoverColor: '#7c2d12',
      accentSoftBg: '#fff7ed',
    },
  },
  {
    id: 'obsidian',
    label: 'Obsidian Slate',
    theme: {
      sidebarBg: '#ffffff',
      sidebarActiveBg: '#0f172a',
      sidebarActiveText: '#ffffff',
      sidebarHoverBg: '#f1f5f9',
      sidebarHoverText: '#0f172a',
      buttonBg: '#0f172a',
      buttonHoverBg: '#334155',
      linkColor: '#0f766e',
      linkHoverColor: '#115e59',
      accentSoftBg: '#f1f5f9',
    },
  },
];

export function mergeDashboardTheme(
  partial?: Partial<DashboardThemeConfig> | null
): DashboardThemeConfig {
  if (!partial) return { ...DEFAULT_DASHBOARD_THEME };
  return {
    sidebarBg: normalizeHexColor(partial.sidebarBg, DEFAULT_DASHBOARD_THEME.sidebarBg),
    sidebarActiveBg: normalizeHexColor(partial.sidebarActiveBg, DEFAULT_DASHBOARD_THEME.sidebarActiveBg),
    sidebarActiveText: normalizeHexColor(partial.sidebarActiveText, DEFAULT_DASHBOARD_THEME.sidebarActiveText),
    sidebarHoverBg: normalizeHexColor(partial.sidebarHoverBg, DEFAULT_DASHBOARD_THEME.sidebarHoverBg),
    sidebarHoverText: normalizeHexColor(partial.sidebarHoverText, DEFAULT_DASHBOARD_THEME.sidebarHoverText),
    buttonBg: normalizeHexColor(partial.buttonBg, DEFAULT_DASHBOARD_THEME.buttonBg),
    buttonHoverBg: normalizeHexColor(partial.buttonHoverBg, DEFAULT_DASHBOARD_THEME.buttonHoverBg),
    linkColor: normalizeHexColor(partial.linkColor, DEFAULT_DASHBOARD_THEME.linkColor),
    linkHoverColor: normalizeHexColor(partial.linkHoverColor, DEFAULT_DASHBOARD_THEME.linkHoverColor),
    accentSoftBg: normalizeHexColor(partial.accentSoftBg, DEFAULT_DASHBOARD_THEME.accentSoftBg),
  };
}

export const DEFAULT_STOREFRONT_THEME: StorefrontThemeConfig = {
  primaryColor: '#059669',
  cardSurfaceColor: '#ffffff',
  cardStyle: 'commerce_dual',
  cardRadius: 'rounded',
  imageAspect: 'square',
  defaultDisplayMode: 'grid',
  defaultColumns: 5,
  showStockBar: true,
  showBuyNow: true,
  showCategoryBadge: false,
  showDescription: false,
  buyNowLabel: 'Buy Now',
  addToCartLabel: 'Add to Cart',
  logoUrl: '/logo.png',
  faviconUrl: '/favicon.png',
  logoHeight: 38,
  showStoreNameWithLogo: false,
  dashboardTheme: { ...DEFAULT_DASHBOARD_THEME },
};

const HEX_COLOR_RE = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;

export function normalizeHexColor(input: string | undefined | null, fallback = '#059669'): string {
  const safeFallback = HEX_COLOR_RE.test(fallback) ? expandHex(fallback) : '#059669';
  if (!input || typeof input !== 'string') return safeFallback;
  const trimmed = input.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return safeFallback;
  return expandHex(trimmed);
}

function expandHex(hex: string): string {
  const raw = hex.replace('#', '');
  if (raw.length === 3) {
    return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`.toLowerCase();
  }
  return `#${raw}`.toLowerCase();
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHexColor(hex).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}

export function darkenHexColor(hex: string, amount = 0.14): string {
  const factor = 1 - Math.max(0, Math.min(0.8, amount));
  const { r, g, b } = hexToRgb(hex);
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n * factor))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Returns '#ffffff' or '#0f172a' based on WCAG relative luminance so text on custom colors stays readable.
 */
export function getAccessibleTextOnHex(hex: string): '#ffffff' | '#0f172a' {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.68 ? '#0f172a' : '#ffffff';
}

export function sanitizeColumns(value: unknown, fallback: StorefrontColumns = 5): StorefrontColumns {
  const n = Number(value);
  if (n === 3 || n === 4 || n === 5 || n === 6) return n;
  return fallback;
}

export function sanitizeCardRadius(value: unknown, fallback: StorefrontCardRadius = 'rounded'): StorefrontCardRadius {
  if (value === 'sharp' || value === 'rounded' || value === 'soft') return value;
  return fallback;
}

export function sanitizeCardStyle(value: unknown, fallback: StorefrontCardStyle = 'commerce_dual'): StorefrontCardStyle {
  if (value === 'commerce_dual' || value === 'classic_minimal') return value;
  return fallback;
}

export function sanitizeImageAspect(value: unknown, fallback: StorefrontImageAspect = 'square'): StorefrontImageAspect {
  if (value === 'square' || value === 'landscape' || value === 'portrait') return value;
  return fallback;
}

export function sanitizeDisplayMode(value: unknown, fallback: StorefrontDisplayMode = 'grid'): StorefrontDisplayMode {
  if (value === 'grid' || value === 'carousel') return value;
  return fallback;
}

export function sanitizeSectionBackground(value: unknown): string {
  if (typeof value !== 'string') return 'transparent';
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'transparent') return 'transparent';
  if (HEX_COLOR_RE.test(trimmed)) return expandHex(trimmed);
  return 'transparent';
}

export function mergeStorefrontTheme(
  partial?: Partial<StorefrontThemeConfig> | null
): StorefrontThemeConfig {
  if (!partial) return { ...DEFAULT_STOREFRONT_THEME };
  return {
    primaryColor: normalizeHexColor(partial.primaryColor, DEFAULT_STOREFRONT_THEME.primaryColor),
    cardSurfaceColor: normalizeHexColor(
      partial.cardSurfaceColor,
      DEFAULT_STOREFRONT_THEME.cardSurfaceColor
    ),
    cardStyle: sanitizeCardStyle(partial.cardStyle, DEFAULT_STOREFRONT_THEME.cardStyle),
    cardRadius: sanitizeCardRadius(partial.cardRadius, DEFAULT_STOREFRONT_THEME.cardRadius),
    imageAspect: sanitizeImageAspect(partial.imageAspect, DEFAULT_STOREFRONT_THEME.imageAspect),
    defaultDisplayMode: sanitizeDisplayMode(
      partial.defaultDisplayMode,
      DEFAULT_STOREFRONT_THEME.defaultDisplayMode
    ),
    defaultColumns: sanitizeColumns(partial.defaultColumns, DEFAULT_STOREFRONT_THEME.defaultColumns),
    showStockBar:
      typeof partial.showStockBar === 'boolean'
        ? partial.showStockBar
        : DEFAULT_STOREFRONT_THEME.showStockBar,
    showBuyNow:
      typeof partial.showBuyNow === 'boolean'
        ? partial.showBuyNow
        : DEFAULT_STOREFRONT_THEME.showBuyNow,
    showCategoryBadge:
      typeof partial.showCategoryBadge === 'boolean'
        ? partial.showCategoryBadge
        : DEFAULT_STOREFRONT_THEME.showCategoryBadge,
    showDescription:
      typeof partial.showDescription === 'boolean'
        ? partial.showDescription
        : DEFAULT_STOREFRONT_THEME.showDescription,
    buyNowLabel:
      typeof partial.buyNowLabel === 'string' && partial.buyNowLabel.trim()
        ? partial.buyNowLabel.trim()
        : DEFAULT_STOREFRONT_THEME.buyNowLabel,
    addToCartLabel:
      typeof partial.addToCartLabel === 'string' && partial.addToCartLabel.trim()
        ? partial.addToCartLabel.trim()
        : DEFAULT_STOREFRONT_THEME.addToCartLabel,
    logoUrl:
      typeof partial.logoUrl === 'string'
        ? partial.logoUrl.trim()
        : DEFAULT_STOREFRONT_THEME.logoUrl,
    faviconUrl:
      typeof partial.faviconUrl === 'string' && partial.faviconUrl.trim()
        ? partial.faviconUrl.trim()
        : DEFAULT_STOREFRONT_THEME.faviconUrl,
    logoHeight:
      typeof partial.logoHeight === 'number' && Number.isFinite(partial.logoHeight)
        ? Math.min(72, Math.max(20, Math.round(partial.logoHeight)))
        : DEFAULT_STOREFRONT_THEME.logoHeight,
    showStoreNameWithLogo:
      typeof partial.showStoreNameWithLogo === 'boolean'
        ? partial.showStoreNameWithLogo
        : DEFAULT_STOREFRONT_THEME.showStoreNameWithLogo,
    ...(Array.isArray(partial.affiliateCategoryRules)
      ? { affiliateCategoryRules: partial.affiliateCategoryRules }
      : {}),
    dashboardTheme: mergeDashboardTheme(partial.dashboardTheme),
  };
}

export interface ResolvedProductDesign {
  displayMode: StorefrontDisplayMode;
  columns: StorefrontColumns;
  primaryColor: string;
  primaryHoverColor: string;
  primaryTintColor: string;
  primaryTextColor: '#ffffff' | '#0f172a';
  cardSurfaceColor: string;
  sectionBackgroundColor: string;
  cardStyle: StorefrontCardStyle;
  cardRadius: StorefrontCardRadius;
  imageAspect: StorefrontImageAspect;
  showStockBar: boolean;
  showBuyNow: boolean;
  showCategoryBadge: boolean;
  showDescription: boolean;
  buyNowLabel: string;
  addToCartLabel: string;
}

export function resolveSectionDesign(
  block?: Pick<
    HomepageBlock,
    | 'displayMode'
    | 'columns'
    | 'accentColor'
    | 'backgroundColor'
    | 'cardStyle'
    | 'showStockBar'
    | 'showBuyNow'
  > | null,
  globalThemeInput?: Partial<StorefrontThemeConfig> | null
): ResolvedProductDesign {
  const globalTheme = mergeStorefrontTheme(globalThemeInput);
  const primaryColor = block?.accentColor
    ? normalizeHexColor(block.accentColor, globalTheme.primaryColor)
    : globalTheme.primaryColor;

  const cardStyle: StorefrontCardStyle =
    block?.cardStyle && block.cardStyle !== 'inherit'
      ? sanitizeCardStyle(block.cardStyle, globalTheme.cardStyle)
      : globalTheme.cardStyle;

  return {
    displayMode: block?.displayMode
      ? sanitizeDisplayMode(block.displayMode, globalTheme.defaultDisplayMode)
      : globalTheme.defaultDisplayMode,
    columns: block?.columns
      ? sanitizeColumns(block.columns, globalTheme.defaultColumns)
      : globalTheme.defaultColumns,
    primaryColor,
    primaryHoverColor: darkenHexColor(primaryColor, 0.14),
    primaryTintColor: hexToRgba(primaryColor, 0.08),
    primaryTextColor: getAccessibleTextOnHex(primaryColor),
    cardSurfaceColor: globalTheme.cardSurfaceColor,
    sectionBackgroundColor: sanitizeSectionBackground(block?.backgroundColor),
    cardStyle,
    cardRadius: globalTheme.cardRadius,
    imageAspect: globalTheme.imageAspect,
    showStockBar:
      typeof block?.showStockBar === 'boolean' ? block.showStockBar : globalTheme.showStockBar,
    showBuyNow:
      typeof block?.showBuyNow === 'boolean' ? block.showBuyNow : globalTheme.showBuyNow,
    showCategoryBadge: globalTheme.showCategoryBadge,
    showDescription: globalTheme.showDescription,
    buyNowLabel: globalTheme.buyNowLabel,
    addToCartLabel: globalTheme.addToCartLabel,
  };
}

export function getGridColsClass(columns: StorefrontColumns): string {
  switch (columns) {
    case 3:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6';
    case 4:
      return 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-5';
    case 5:
      return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4';
    case 6:
      return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5';
  }
}

export function getCarouselItemWidthClass(columns: StorefrontColumns): string {
  switch (columns) {
    case 3:
      return 'w-[280px] sm:w-[320px] lg:w-[380px]';
    case 4:
      return 'w-[240px] sm:w-[270px] lg:w-[300px]';
    case 5:
      return 'w-[215px] sm:w-[235px] lg:w-[255px]';
    case 6:
      return 'w-[195px] sm:w-[215px] lg:w-[225px]';
  }
}

export function getCardRadiusClasses(radius: StorefrontCardRadius): {
  card: string;
  image: string;
  button: string;
} {
  switch (radius) {
    case 'sharp':
      return { card: 'rounded-sm', image: 'rounded-none', button: 'rounded-sm' };
    case 'soft':
      return { card: 'rounded-2xl', image: 'rounded-xl', button: 'rounded-xl' };
    case 'rounded':
    default:
      return { card: 'rounded-xl', image: 'rounded-lg', button: 'rounded-lg' };
  }
}

export function getImageAspectClass(aspect: StorefrontImageAspect): string {
  switch (aspect) {
    case 'landscape':
      return 'aspect-[4/3]';
    case 'portrait':
      return 'aspect-[4/5]';
    case 'square':
    default:
      return 'aspect-square';
  }
}

export interface StockProgressMetrics {
  available: number;
  percent: number;
  demandLabel: string;
  tone: 'out' | 'high' | 'normal';
}

export function getStockProgressMetrics(
  stockQty: number,
  lowStockThreshold = 5
): StockProgressMetrics {
  const safeStock = Math.max(0, Math.floor(Number.isFinite(stockQty) ? stockQty : 0));
  const safeThreshold = Math.max(1, Math.floor(Number.isFinite(lowStockThreshold) ? lowStockThreshold : 5));

  if (safeStock <= 0) {
    return {
      available: 0,
      percent: 0,
      demandLabel: 'OUT OF STOCK',
      tone: 'out',
    };
  }

  if (safeStock <= safeThreshold) {
    const pct = Math.max(14, Math.min(35, Math.round((safeStock / Math.max(10, safeThreshold * 2)) * 100)));
    return {
      available: safeStock,
      percent: pct,
      demandLabel: 'HIGH DEMAND!',
      tone: 'high',
    };
  }

  // Scale smoothly up to 100% around 40+ units while keeping visual bar clean
  const scaled = Math.min(100, Math.max(36, Math.round((safeStock / 40) * 100)));
  return {
    available: safeStock,
    percent: scaled,
    demandLabel: safeStock <= 15 ? 'HIGH DEMAND!' : 'IN STOCK',
    tone: safeStock <= 15 ? 'high' : 'normal',
  };
}
