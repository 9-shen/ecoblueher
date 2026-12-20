-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('super_admin', 'manager', 'support', 'customer');

-- CreateEnum
CREATE TYPE "AffiliateStatus" AS ENUM ('none', 'pending', 'approved', 'suspended');

-- CreateEnum
CREATE TYPE "ProductType" AS ENUM ('simple', 'variable');

-- CreateEnum
CREATE TYPE "AttributeDisplayType" AS ENUM ('color', 'size', 'select');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('pending_payment', 'awaiting_wire', 'processing', 'on_hold', 'shipped', 'delivered', 'completed', 'cancelled', 'refunded', 'failed');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('cod', 'wire', 'paypal', 'youcan_pay', 'wallet');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'awaiting_wire', 'paid', 'failed', 'refunded');

-- CreateEnum
CREATE TYPE "CommissionPolicy" AS ENUM ('stack', 'affiliate_priority', 'mlm_only', 'affiliate_only');

-- CreateEnum
CREATE TYPE "CommissionValueType" AS ENUM ('percentage', 'fixed');

-- CreateEnum
CREATE TYPE "CommissionStatus" AS ENUM ('pending', 'approved', 'paid', 'reversed');

-- CreateEnum
CREATE TYPE "PayoutSource" AS ENUM ('affiliate', 'mlm', 'cashback');

-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('pending', 'requested', 'approved', 'paid', 'declined', 'rejected');

-- CreateEnum
CREATE TYPE "PayoutMethod" AS ENUM ('paypal', 'wire_transfer', 'bank_transfer', 'custom', 'wallet_credit');

-- CreateEnum
CREATE TYPE "CurrencyCode" AS ENUM ('MAD', 'EUR', 'USD');

-- CreateEnum
CREATE TYPE "HomepageBlockType" AS ENUM ('hero_slider', 'categories_carousel', 'flash_sales', 'category_showcase', 'featured_products', 'craft_story', 'growth_program');

-- CreateEnum
CREATE TYPE "StorefrontDisplayMode" AS ENUM ('grid', 'carousel');

-- CreateEnum
CREATE TYPE "StorefrontCardStyle" AS ENUM ('commerce_dual', 'classic_minimal');

-- CreateEnum
CREATE TYPE "StorefrontCardRadius" AS ENUM ('sharp', 'rounded', 'soft');

-- CreateEnum
CREATE TYPE "StorefrontImageAspect" AS ENUM ('square', 'landscape', 'portrait');

-- CreateTable
CREATE TABLE "users" (
    "id" VARCHAR(64) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "phone" VARCHAR(40) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'customer',
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "referral_code" VARCHAR(40) NOT NULL,
    "sponsor_id" VARCHAR(64),
    "affiliate_status" "AffiliateStatus" NOT NULL DEFAULT 'none',
    "affiliate_commission_override" DECIMAL(10,2),
    "affiliate_commission_type" "CommissionValueType" DEFAULT 'percentage',
    "wallet_balance" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "program_balances" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_addresses" (
    "id" VARCHAR(64) NOT NULL,
    "user_id" VARCHAR(64) NOT NULL,
    "label" VARCHAR(60) NOT NULL,
    "full_name" VARCHAR(160) NOT NULL,
    "phone" VARCHAR(40) NOT NULL,
    "country" VARCHAR(80) NOT NULL,
    "city" VARCHAR(80) NOT NULL,
    "line1" VARCHAR(255) NOT NULL,
    "line2" VARCHAR(255),
    "postal_code" VARCHAR(24) NOT NULL,

    CONSTRAINT "user_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_payout_preferences" (
    "id" VARCHAR(64) NOT NULL,
    "user_id" VARCHAR(64) NOT NULL,
    "method" VARCHAR(32) NOT NULL,
    "paypal_email" VARCHAR(255),
    "bank_name" VARCHAR(120),
    "account_holder" VARCHAR(160),
    "iban_or_rib" VARCHAR(64),
    "swift_code" VARCHAR(24),
    "custom_method_name" VARCHAR(80),
    "custom_details" TEXT,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "user_payout_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" VARCHAR(64) NOT NULL,
    "parent_id" VARCHAR(64),
    "name" VARCHAR(160) NOT NULL,
    "slug" VARCHAR(160) NOT NULL,
    "description" TEXT NOT NULL,
    "featured_image" TEXT,
    "meta_title" VARCHAR(160),
    "meta_description" VARCHAR(320),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "is_default" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" VARCHAR(64) NOT NULL,
    "product_type" "ProductType" NOT NULL DEFAULT 'simple',
    "title" VARCHAR(200) NOT NULL,
    "slug" VARCHAR(200) NOT NULL,
    "short_description" TEXT NOT NULL,
    "long_description" TEXT NOT NULL,
    "sku" VARCHAR(80) NOT NULL,
    "regular_price" DECIMAL(12,2) NOT NULL,
    "sale_price" DECIMAL(12,2),
    "wholesale_price" DECIMAL(12,2),
    "wholesale_min_qty" INTEGER,
    "stock_qty" INTEGER NOT NULL DEFAULT 0,
    "low_stock_threshold" INTEGER NOT NULL DEFAULT 3,
    "featured_image" TEXT NOT NULL,
    "gallery_images" JSONB NOT NULL DEFAULT '[]',
    "tags" JSONB NOT NULL DEFAULT '[]',
    "weight_kg" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "dimensions" VARCHAR(80) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'published',
    "affiliate_commission_override" DECIMAL(10,2),
    "affiliate_commission_type" "CommissionValueType" NOT NULL DEFAULT 'percentage',
    "mlm_excluded" BOOLEAN NOT NULL DEFAULT false,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_categories" (
    "product_id" VARCHAR(64) NOT NULL,
    "category_id" VARCHAR(64) NOT NULL,

    CONSTRAINT "product_categories_pkey" PRIMARY KEY ("product_id","category_id")
);

-- CreateTable
CREATE TABLE "product_attributes" (
    "id" VARCHAR(64) NOT NULL,
    "product_id" VARCHAR(64) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "values" JSONB NOT NULL,
    "used_for_variations" BOOLEAN NOT NULL DEFAULT true,
    "display_type" "AttributeDisplayType" NOT NULL DEFAULT 'select',
    "swatches" JSONB,

    CONSTRAINT "product_attributes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variations" (
    "id" VARCHAR(64) NOT NULL,
    "product_id" VARCHAR(64) NOT NULL,
    "sku" VARCHAR(100) NOT NULL,
    "attributes" JSONB NOT NULL,
    "regular_price" DECIMAL(12,2) NOT NULL,
    "sale_price" DECIMAL(12,2),
    "wholesale_price" DECIMAL(12,2),
    "stock_qty" INTEGER NOT NULL DEFAULT 0,
    "image" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "product_variations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupons" (
    "code" VARCHAR(40) NOT NULL,
    "type" "CommissionValueType" NOT NULL,
    "value" DECIMAL(10,2) NOT NULL,
    "min_order_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coupons_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" VARCHAR(64) NOT NULL,
    "number" VARCHAR(40) NOT NULL,
    "order_type" VARCHAR(20) NOT NULL DEFAULT 'retail',
    "user_id" VARCHAR(64),
    "customer_name" VARCHAR(160) NOT NULL,
    "customer_email" VARCHAR(255) NOT NULL,
    "customer_phone" VARCHAR(40) NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'pending_payment',
    "subtotal" DECIMAL(12,2) NOT NULL,
    "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "coupon_code" VARCHAR(40),
    "shipping" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "tax" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL,
    "currency" "CurrencyCode" NOT NULL DEFAULT 'MAD',
    "payment_method" "PaymentMethod" NOT NULL,
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "transaction_id" VARCHAR(120),
    "affiliate_id" VARCHAR(64),
    "affiliate_code" VARCHAR(40),
    "sponsor_chain_snapshot" JSONB NOT NULL DEFAULT '[]',
    "shipping_address" JSONB NOT NULL,
    "cashback_amount" DECIMAL(10,2),
    "cashback_status" VARCHAR(20),
    "cashback_type" "CommissionValueType",
    "cashback_rate_or_amount" DECIMAL(10,2),
    "customer_order_sequence" INTEGER,
    "wallet_amount_used" DECIMAL(12,2),
    "wallet_source_breakdown" JSONB,
    "wallet_refunded" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" VARCHAR(64) NOT NULL,
    "order_id" VARCHAR(64) NOT NULL,
    "product_id" VARCHAR(64) NOT NULL,
    "variation_id" VARCHAR(64),
    "variation_label" VARCHAR(160),
    "title" VARCHAR(200) NOT NULL,
    "sku" VARCHAR(100) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_notes" (
    "id" VARCHAR(64) NOT NULL,
    "order_id" VARCHAR(64) NOT NULL,
    "author" VARCHAR(120) NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "affiliate_links" (
    "id" VARCHAR(64) NOT NULL,
    "affiliate_id" VARCHAR(64) NOT NULL,
    "target_type" VARCHAR(20) NOT NULL,
    "target_id" VARCHAR(64),
    "target_label" VARCHAR(200) NOT NULL,
    "url" TEXT NOT NULL,
    "short_code" VARCHAR(40) NOT NULL,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "unique_visitors" INTEGER NOT NULL DEFAULT 0,
    "conversions" INTEGER NOT NULL DEFAULT 0,
    "revenue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "commission_earned" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "affiliate_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mlm_levels" (
    "id" VARCHAR(64) NOT NULL,
    "level" INTEGER NOT NULL,
    "type" "CommissionValueType" NOT NULL,
    "value" DECIMAL(10,2) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "mlm_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "category_mlm_rules" (
    "id" VARCHAR(64) NOT NULL,
    "scope_key" VARCHAR(80) NOT NULL,
    "category_id" VARCHAR(64),
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "min_order_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "levels" JSONB NOT NULL,

    CONSTRAINT "category_mlm_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commission_records" (
    "id" VARCHAR(64) NOT NULL,
    "order_id" VARCHAR(64) NOT NULL,
    "order_number" VARCHAR(40) NOT NULL,
    "beneficiary_id" VARCHAR(64) NOT NULL,
    "beneficiary_name" VARCHAR(160) NOT NULL,
    "source" VARCHAR(20) NOT NULL,
    "level" INTEGER,
    "type" "CommissionValueType" NOT NULL,
    "rate_or_amount" DECIMAL(10,2) NOT NULL,
    "base_amount" DECIMAL(12,2) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "CommissionStatus" NOT NULL DEFAULT 'pending',
    "policy_applied" "CommissionPolicy" NOT NULL,
    "category_id" VARCHAR(64),
    "category_name" VARCHAR(160),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_at" TIMESTAMP(3),

    CONSTRAINT "commission_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_transactions" (
    "id" VARCHAR(64) NOT NULL,
    "user_id" VARCHAR(64) NOT NULL,
    "type" VARCHAR(20) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "description" TEXT NOT NULL,
    "reference_id" VARCHAR(80) NOT NULL,
    "balance_after" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wallet_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payout_requests" (
    "id" VARCHAR(64) NOT NULL,
    "user_id" VARCHAR(64) NOT NULL,
    "user_name" VARCHAR(160) NOT NULL,
    "source" "PayoutSource" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" "PayoutMethod" NOT NULL,
    "account_details" TEXT NOT NULL,
    "status" "PayoutStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMP(3),

    CONSTRAINT "payout_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_gateways" (
    "id" "PaymentMethod" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "fee" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "sandbox_mode" BOOLEAN NOT NULL DEFAULT true,
    "min_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "max_amount" DECIMAL(12,2) NOT NULL DEFAULT 100000,
    "details" TEXT,
    "public_key" VARCHAR(255),

    CONSTRAINT "payment_gateways_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hero_slides" (
    "id" VARCHAR(64) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "subtitle" TEXT NOT NULL,
    "button_text" VARCHAR(80) NOT NULL,
    "button_link" VARCHAR(255) NOT NULL,
    "image" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "hero_slides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homepage_blocks" (
    "id" VARCHAR(64) NOT NULL,
    "type" "HomepageBlockType" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "subtitle" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "item_count" INTEGER NOT NULL DEFAULT 6,
    "category_id" VARCHAR(64),
    "category_ids" JSONB,
    "cta_label" VARCHAR(80),
    "cta_href" VARCHAR(255),
    "flash_ends_at" TIMESTAMP(3),
    "flash_badge_text" VARCHAR(80),
    "flash_product_ids" JSONB,
    "display_mode" "StorefrontDisplayMode",
    "columns" INTEGER,
    "accent_color" VARCHAR(24),
    "background_color" VARCHAR(24),
    "card_style" VARCHAR(32),
    "show_stock_bar" BOOLEAN,
    "show_buy_now" BOOLEAN,

    CONSTRAINT "homepage_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cms_pages" (
    "id" VARCHAR(64) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "excerpt" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_messages" (
    "id" VARCHAR(64) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "subject" VARCHAR(200) NOT NULL,
    "message" TEXT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'new',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "store_name" VARCHAR(120) NOT NULL DEFAULT 'ecoblueher',
    "currency" "CurrencyCode" NOT NULL DEFAULT 'MAD',
    "vat_rate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "flat_shipping_fee" DECIMAL(10,2) NOT NULL DEFAULT 45,
    "free_shipping_threshold" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "free_shipping_by_qty_enabled" BOOLEAN NOT NULL DEFAULT false,
    "free_shipping_min_qty" INTEGER NOT NULL DEFAULT 3,
    "wholesale_min_order_qty" INTEGER NOT NULL DEFAULT 5,
    "guest_checkout_enabled" BOOLEAN NOT NULL DEFAULT true,
    "max_image_upload_size_mb" INTEGER NOT NULL DEFAULT 1,
    "affiliate_enabled" BOOLEAN NOT NULL DEFAULT true,
    "affiliate_cookie_days" INTEGER NOT NULL DEFAULT 30,
    "affiliate_attribution_model" VARCHAR(20) NOT NULL DEFAULT 'last_click',
    "affiliate_block_self_referral" BOOLEAN NOT NULL DEFAULT true,
    "affiliate_default_rate" DECIMAL(10,2) NOT NULL DEFAULT 8,
    "affiliate_default_commission_type" "CommissionValueType" DEFAULT 'percentage',
    "affiliate_hold_days" INTEGER NOT NULL DEFAULT 14,
    "affiliate_min_payout" DECIMAL(10,2) NOT NULL DEFAULT 200,
    "affiliate_auto_approve" BOOLEAN NOT NULL DEFAULT false,
    "mlm_enabled" BOOLEAN NOT NULL DEFAULT true,
    "mlm_min_order_amount" DECIMAL(12,2) NOT NULL DEFAULT 100,
    "program_policy" "CommissionPolicy" NOT NULL DEFAULT 'stack',
    "cashback_enabled" BOOLEAN NOT NULL DEFAULT true,
    "cashback_type" "CommissionValueType" NOT NULL DEFAULT 'fixed',
    "cashback_value" DECIMAL(10,2) NOT NULL DEFAULT 5,
    "storefront_theme" JSONB,
    "shop_mega_menu" JSONB,

    CONSTRAINT "store_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_referral_code_key" ON "users"("referral_code");

-- CreateIndex
CREATE INDEX "idx_users_sponsor_id" ON "users"("sponsor_id");

-- CreateIndex
CREATE INDEX "idx_users_role_status" ON "users"("role", "status");

-- CreateIndex
CREATE INDEX "idx_user_addresses_user_id" ON "user_addresses"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_payout_preferences_user_id_key" ON "user_payout_preferences"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE INDEX "idx_categories_parent_id" ON "categories"("parent_id");

-- CreateIndex
CREATE INDEX "idx_categories_sort_visible" ON "categories"("sort_order", "visible");

-- CreateIndex
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "products_sku_key" ON "products"("sku");

-- CreateIndex
CREATE INDEX "idx_products_status_featured" ON "products"("status", "featured");

-- CreateIndex
CREATE INDEX "idx_product_categories_category_id" ON "product_categories"("category_id");

-- CreateIndex
CREATE INDEX "idx_product_attributes_product_id" ON "product_attributes"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_variations_sku_key" ON "product_variations"("sku");

-- CreateIndex
CREATE INDEX "idx_product_variations_product_id" ON "product_variations"("product_id");

-- CreateIndex
CREATE INDEX "idx_coupons_active_expires" ON "coupons"("active", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "orders_number_key" ON "orders"("number");

-- CreateIndex
CREATE INDEX "idx_orders_user_id" ON "orders"("user_id");

-- CreateIndex
CREATE INDEX "idx_orders_status_created_at" ON "orders"("status", "created_at");

-- CreateIndex
CREATE INDEX "idx_orders_affiliate_id" ON "orders"("affiliate_id");

-- CreateIndex
CREATE INDEX "idx_order_items_order_id" ON "order_items"("order_id");

-- CreateIndex
CREATE INDEX "idx_order_items_product_id" ON "order_items"("product_id");

-- CreateIndex
CREATE INDEX "idx_order_notes_order_id" ON "order_notes"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "affiliate_links_short_code_key" ON "affiliate_links"("short_code");

-- CreateIndex
CREATE INDEX "idx_affiliate_links_affiliate_id" ON "affiliate_links"("affiliate_id");

-- CreateIndex
CREATE UNIQUE INDEX "mlm_levels_level_key" ON "mlm_levels"("level");

-- CreateIndex
CREATE UNIQUE INDEX "category_mlm_rules_scope_key_key" ON "category_mlm_rules"("scope_key");

-- CreateIndex
CREATE INDEX "idx_category_mlm_rules_category_id" ON "category_mlm_rules"("category_id");

-- CreateIndex
CREATE INDEX "idx_commissions_order_id" ON "commission_records"("order_id");

-- CreateIndex
CREATE INDEX "idx_commissions_beneficiary_id" ON "commission_records"("beneficiary_id");

-- CreateIndex
CREATE INDEX "idx_commissions_source_status" ON "commission_records"("source", "status");

-- CreateIndex
CREATE INDEX "idx_commission_records_category_id" ON "commission_records"("category_id");

-- CreateIndex
CREATE INDEX "idx_wallet_tx_user_created" ON "wallet_transactions"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_wallet_tx_reference_id" ON "wallet_transactions"("reference_id");

-- CreateIndex
CREATE INDEX "idx_payouts_user_id" ON "payout_requests"("user_id");

-- CreateIndex
CREATE INDEX "idx_payouts_source_status" ON "payout_requests"("source", "status");

-- CreateIndex
CREATE INDEX "idx_payment_gateways_enabled" ON "payment_gateways"("enabled");

-- CreateIndex
CREATE INDEX "idx_hero_slides_order_active" ON "hero_slides"("sort_order", "active");

-- CreateIndex
CREATE INDEX "idx_homepage_blocks_order_active" ON "homepage_blocks"("sort_order", "active");

-- CreateIndex
CREATE UNIQUE INDEX "cms_pages_slug_key" ON "cms_pages"("slug");

-- CreateIndex
CREATE INDEX "idx_contact_messages_status_created" ON "contact_messages"("status", "created_at");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_sponsor_id_fkey" FOREIGN KEY ("sponsor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_addresses" ADD CONSTRAINT "user_addresses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_payout_preferences" ADD CONSTRAINT "user_payout_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_attributes" ADD CONSTRAINT "product_attributes_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variations" ADD CONSTRAINT "product_variations_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_coupon_code_fkey" FOREIGN KEY ("coupon_code") REFERENCES "coupons"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_payment_method_fkey" FOREIGN KEY ("payment_method") REFERENCES "payment_gateways"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_affiliate_id_fkey" FOREIGN KEY ("affiliate_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_variation_id_fkey" FOREIGN KEY ("variation_id") REFERENCES "product_variations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_notes" ADD CONSTRAINT "order_notes_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affiliate_links" ADD CONSTRAINT "affiliate_links_affiliate_id_fkey" FOREIGN KEY ("affiliate_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category_mlm_rules" ADD CONSTRAINT "category_mlm_rules_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_records" ADD CONSTRAINT "commission_records_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_records" ADD CONSTRAINT "commission_records_beneficiary_id_fkey" FOREIGN KEY ("beneficiary_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_records" ADD CONSTRAINT "commission_records_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payout_requests" ADD CONSTRAINT "payout_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homepage_blocks" ADD CONSTRAINT "homepage_blocks_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
