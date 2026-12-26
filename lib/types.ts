export type UserRole =
  | 'super_admin'
  | 'manager'
  | 'support'
  | 'customer';

export type AffiliateStatus = 'none' | 'pending' | 'approved' | 'suspended';

export type CurrencyCode = 'MAD' | 'EUR' | 'USD';

export type LanguageCode = 'en' | 'fr' | 'ar';

export type PaymentMethod = 'cod' | 'wire' | 'paypal' | 'youcan_pay' | 'wallet';

export type PaymentStatus = 'pending' | 'awaiting_wire' | 'paid' | 'failed' | 'refunded';

export type OrderStatus =
  | 'pending_payment'
  | 'awaiting_wire'
  | 'processing'
  | 'on_hold'
  | 'shipped'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'refunded'
  | 'failed';

export type CommissionProgramPolicy =
  | 'stack'
  | 'affiliate_priority'
  | 'mlm_only'
  | 'affiliate_only';

export type CommissionValueType = 'percentage' | 'fixed';

export type CommissionStatus = 'pending' | 'approved' | 'paid' | 'reversed';

export type PayoutStatus =
  | 'pending'
  | 'requested'
  | 'approved'
  | 'paid'
  | 'declined'
  | 'rejected';

export type PayoutMethod =
  | 'paypal'
  | 'wire_transfer'
  | 'bank_transfer'
  | 'custom'
  | 'wallet_credit';

export type PreferredPayoutMethodType = 'paypal' | 'wire_transfer' | 'custom';

export interface PayoutPreference {
  method: PreferredPayoutMethodType;
  paypalEmail?: string;
  bankName?: string;
  accountHolder?: string;
  ibanOrRib?: string;
  swiftCode?: string;
  customMethodName?: string;
  customDetails?: string;
  updatedAt?: string;
}

export type PayoutSource = 'affiliate' | 'mlm' | 'cashback';

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  country: string;
  city: string;
  line1: string;
  line2?: string;
  postalCode: string;
}

export interface ProgramWalletBalances {
  affiliate: number;
  mlm: number;
  cashback: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password: string; // Prototype localStorage auth only
  phone: string;
  role: UserRole;
  status: 'active' | 'suspended';
  referralCode: string;
  sponsorId: string | null;
  affiliateStatus: AffiliateStatus;
  affiliateCommissionOverride?: number; // optional % or fixed MAD/unit override
  affiliateCommissionType?: CommissionValueType;
  walletBalance: number;
  programBalances?: ProgramWalletBalances;
  payoutPreference?: PayoutPreference;
  createdAt: string;
  addresses: Address[];
}

export interface Category {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string;
  featuredImage?: string;
  metaTitle?: string;
  metaDescription?: string;
  sortOrder: number;
  visible: boolean;
  isDefault?: boolean;
}

export type ProductType = 'simple' | 'variable';

export type ProductAttributeDisplayType = 'color' | 'size' | 'select';

export interface ProductAttribute {
  id: string;
  name: string;
  values: string[];
  usedForVariations: boolean;
  displayType?: ProductAttributeDisplayType;
  swatches?: Record<string, string>;
}

export interface ProductVariation {
  id: string;
  sku: string;
  attributes: Record<string, string>;
  regularPrice: number;
  salePrice: number | null;
  wholesalePrice?: number | null;
  stockQty: number;
  image?: string;
  enabled: boolean;
}

export interface Product {
  id: string;
  productType?: ProductType;
  title: string;
  slug: string;
  shortDescription: string;
  longDescription: string;
  sku: string;
  regularPrice: number;
  salePrice: number | null;
  wholesalePrice?: number | null;
  wholesaleMinQty?: number;
  stockQty: number;
  lowStockThreshold: number;
  featuredImage: string;
  galleryImages: string[];
  categoryIds: string[];
  tags: string[];
  weightKg: number;
  dimensions: string;
  status: 'draft' | 'published' | 'private';
  attributes?: ProductAttribute[];
  variations?: ProductVariation[];
  affiliateCommissionOverride?: number | null; // % or fixed MAD depending on affiliateCommissionType
  affiliateCommissionType?: CommissionValueType;
  mlmExcluded?: boolean;
  featured?: boolean;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  variationId?: string;
  variationLabel?: string;
  quantity: number;
}

export interface Coupon {
  code: string;
  type: CommissionValueType;
  value: number;
  minOrderAmount: number;
  active: boolean;
  expiresAt: string;
}

export interface OrderItem {
  productId: string;
  variationId?: string;
  variationLabel?: string;
  title: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface CommissionRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  beneficiaryId: string;
  beneficiaryName: string;
  source: 'affiliate' | 'mlm';
  level: number | null; // null for affiliate, 1..N for MLM
  type: CommissionValueType;
  rateOrAmount: number;
  baseAmount: number;
  amount: number;
  status: CommissionStatus;
  policyApplied: CommissionProgramPolicy;
  categoryId?: string | null;
  categoryName?: string | null;
  createdAt: string;
  approvedAt?: string;
}

export interface OrderNote {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface Order {
  id: string;
  number: string;
  orderType?: 'retail' | 'wholesale';
  userId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  couponCode?: string;
  shipping: number;
  tax: number;
  total: number;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionId?: string;
  affiliateId: string | null;
  affiliateCode?: string | null;
  sponsorChainSnapshot: string[]; // upline user IDs [L1, L2, L3...]
  shippingAddress: {
    fullName: string;
    phone: string;
    city: string;
    country: string;
    line1: string;
    postalCode: string;
  };
  items: OrderItem[];
  notes: OrderNote[];
  cashbackAmount?: number;
  cashbackStatus?: 'pending' | 'credited' | 'reversed';
  cashbackType?: CommissionValueType;
  cashbackRateOrAmount?: number;
  customerOrderSequence?: number;
  walletAmountUsed?: number;
  walletSourceBreakdown?: ProgramWalletBalances & { storeCredit?: number };
  walletRefunded?: boolean;
  createdAt: string;
}

export interface AffiliateLink {
  id: string;
  affiliateId: string;
  targetType: 'home' | 'category' | 'product';
  targetId?: string;
  targetLabel: string;
  url: string;
  shortCode: string;
  clicks: number;
  uniqueVisitors: number;
  conversions: number;
  revenue: number;
  commissionEarned: number;
  createdAt: string;
}

export interface MlmLevel {
  id: string;
  level: number;
  type: CommissionValueType;
  value: number;
  active: boolean;
}

export interface CategoryMlmRule {
  categoryId: string; // Category.id or '__wholesale__'
  enabled: boolean;
  minOrderAmount: number;
  levels: MlmLevel[];
}

export interface CategoryAffiliateRule {
  categoryId: string; // Matches Category.id
  enabled: boolean;
  type: CommissionValueType;
  value: number; // % or fixed MAD / unit
}

export interface MlmTreeNode {
  user: User;
  level: number;
  personalSales: number;
  teamSales: number;
  commissionsGenerated: number;
  directCount: number;
  totalDownlineCount: number;
  children: MlmTreeNode[];
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: 'credit' | 'debit' | 'reversal' | 'payout';
  amount: number;
  description: string;
  referenceId: string;
  balanceAfter: number;
  createdAt: string;
}

export interface PayoutRequest {
  id: string;
  userId: string;
  userName: string;
  source: PayoutSource;
  amount: number;
  method: PayoutMethod;
  accountDetails: string;
  status: PayoutStatus;
  createdAt: string;
  processedAt?: string;
}

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  buttonText: string;
  buttonLink: string;
  image: string;
  active: boolean;
  order: number;
}

export type HomepageBlockType =
  | 'hero_slider'
  | 'categories_carousel'
  | 'flash_sales'
  | 'category_showcase'
  | 'featured_products'
  | 'craft_story'
  | 'growth_program';

export type StorefrontDisplayMode = 'grid' | 'carousel';
export type StorefrontColumns = 3 | 4 | 5 | 6;
export type StorefrontCardStyle = 'commerce_dual' | 'classic_minimal';
export type StorefrontCardRadius = 'sharp' | 'rounded' | 'soft';
export type StorefrontImageAspect = 'square' | 'landscape' | 'portrait';

export interface DashboardThemeConfig {
  sidebarBg: string;
  sidebarActiveBg: string;
  sidebarActiveText: string;
  sidebarHoverBg: string;
  sidebarHoverText: string;
  buttonBg: string;
  buttonHoverBg: string;
  linkColor: string;
  linkHoverColor: string;
  accentSoftBg: string;
}

export interface StorefrontThemeConfig {
  primaryColor: string;
  cardSurfaceColor: string;
  cardStyle: StorefrontCardStyle;
  cardRadius: StorefrontCardRadius;
  imageAspect: StorefrontImageAspect;
  defaultDisplayMode: StorefrontDisplayMode;
  defaultColumns: StorefrontColumns;
  showStockBar: boolean;
  showBuyNow: boolean;
  showCategoryBadge: boolean;
  showDescription: boolean;
  buyNowLabel: string;
  addToCartLabel: string;
  logoUrl?: string;
  faviconUrl?: string;
  logoHeight?: number;
  showStoreNameWithLogo?: boolean;
  affiliateCategoryRules?: CategoryAffiliateRule[];
  dashboardTheme?: DashboardThemeConfig;
}

export type MegaMenuColumns = 2 | 3 | 4;

export interface MegaMenuPromoCard {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  href: string;
  ctaLabel: string;
  active: boolean;
}

export interface ShopMegaMenuConfig {
  enabled: boolean;
  heading: string;
  viewAllLabel: string;
  columns: MegaMenuColumns;
  maxCategories: number;
  showCategoryThumbnails: boolean;
  showSubcategories: boolean;
  showProductCounts: boolean;
  showPromoCards: boolean;
  categorySelectionMode: 'auto' | 'custom';
  selectedCategoryIds: string[];
  promoCards: MegaMenuPromoCard[];
}

export interface HomepageBlock {
  id: string;
  type: HomepageBlockType;
  title: string;
  subtitle: string;
  active: boolean;
  order: number;
  itemCount: number;
  categoryId?: string | null;
  categoryIds?: string[];
  ctaLabel?: string;
  ctaHref?: string;
  flashEndsAt?: string;
  flashBadgeText?: string;
  flashProductIds?: string[];
  // Per-section visual & layout customization
  displayMode?: StorefrontDisplayMode;
  columns?: StorefrontColumns;
  accentColor?: string;
  backgroundColor?: string;
  cardStyle?: 'inherit' | StorefrontCardStyle;
  showStockBar?: boolean;
  showBuyNow?: boolean;
}

export interface CmsPage {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  updatedAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'replied';
  createdAt: string;
}

export interface PaymentGatewayConfig {
  id: PaymentMethod;
  title: string;
  description: string;
  enabled: boolean;
  fee: number;
  sandboxMode: boolean;
  minAmount: number;
  maxAmount: number;
  details?: string; // e.g., Bank IBAN for Wire Transfer
  publicKey?: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  supportEmail: string;
  phone: string;
  address: string;
  currency: CurrencyCode;
  language: LanguageCode;
  vatRate: number; // % (0 by default — no TVA)
  flatShippingFee: number;
  freeShippingThreshold: number; // optional order amount threshold (0 = disabled)
  freeShippingByQtyEnabled: boolean;
  freeShippingMinQty: number; // free shipping when total item quantity > this number
  wholesaleMinOrderQty: number; // minimum total units required to unlock wholesale checkout
  guestCheckoutEnabled: boolean;
  maxImageUploadSizeMb: number;
  // Affiliate settings
  affiliateEnabled: boolean;
  affiliateCookieDays: number;
  affiliateAttributionModel: 'last_click' | 'first_click';
  affiliateBlockSelfReferral: boolean;
  affiliateDefaultRate: number; // % or fixed MAD / unit depending on affiliateDefaultCommissionType
  affiliateDefaultCommissionType?: CommissionValueType;
  affiliateHoldDays: number;
  affiliateMinPayout: number;
  affiliateAutoApprove: boolean;
  categoryAffiliateRules?: CategoryAffiliateRule[];
  // MLM settings
  mlmEnabled: boolean;
  mlmMinOrderAmount: number;
  programPolicy: CommissionProgramPolicy;
  categoryMlmRules?: CategoryMlmRule[];
  // Cashback settings (2nd+ order customer reward)
  cashbackEnabled: boolean;
  cashbackType: CommissionValueType;
  cashbackValue: number;
  // SMTP settings
  smtpHost: string;
  smtpPort: number;
  smtpFromName: string;
  smtpFromEmail: string;
  emailOrderConfirmationTemplate: string;
  emailWireInstructionsTemplate: string;
  // Storefront visual theme & product card design
  storefrontTheme?: StorefrontThemeConfig;
  // Shop navigation mega menu configuration
  shopMegaMenu?: ShopMegaMenuConfig;
}

export interface AffiliateAttribution {
  code: string;
  affiliateId: string;
  setAt: number;
  expiresAt: number;
  landingPath: string;
}
