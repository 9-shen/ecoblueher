import {
  AffiliateStatus,
  CommissionPolicy,
  CommissionValueType,
  CurrencyCode,
  PaymentMethod,
  PrismaClient,
  UserRole,
} from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding EcoBlueHer database (idempotent)...');

  // 1. Singleton Store Settings
  await prisma.storeSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      storeName: 'ecoblueher',
      currency: CurrencyCode.MAD,
      vatRate: 0,
      flatShippingFee: 45,
      freeShippingThreshold: 0,
      freeShippingByQtyEnabled: false,
      freeShippingMinQty: 3,
      wholesaleMinOrderQty: 5,
      guestCheckoutEnabled: true,
      maxImageUploadSizeMb: 1,
      affiliateEnabled: true,
      affiliateCookieDays: 30,
      affiliateAttributionModel: 'last_click',
      affiliateBlockSelfReferral: true,
      affiliateDefaultRate: 8,
      affiliateDefaultCommissionType: CommissionValueType.percentage,
      affiliateHoldDays: 14,
      affiliateMinPayout: 200,
      affiliateAutoApprove: false,
      mlmEnabled: true,
      mlmMinOrderAmount: 100,
      programPolicy: CommissionPolicy.stack,
      cashbackEnabled: true,
      cashbackType: CommissionValueType.fixed,
      cashbackValue: 5,
    },
  });

  // 2. Payment Gateways
  const gateways = [
    {
      id: PaymentMethod.cod,
      title: 'Cash on Delivery (COD)',
      description: 'Pay in cash upon delivery across Morocco.',
      enabled: true,
      fee: 0,
      sandboxMode: false,
      minAmount: 0,
      maxAmount: 10000,
    },
    {
      id: PaymentMethod.wire,
      title: 'Bank Wire Transfer (RIB / IBAN)',
      description: 'Transfer directly to our Moroccan bank account.',
      enabled: true,
      fee: 0,
      sandboxMode: false,
      minAmount: 0,
      maxAmount: 100000,
    },
    {
      id: PaymentMethod.youcan_pay,
      title: 'YouCan Pay (CMI / Cards)',
      description: 'Secure Moroccan & international card payment.',
      enabled: true,
      fee: 0,
      sandboxMode: true,
      minAmount: 10,
      maxAmount: 50000,
    },
    {
      id: PaymentMethod.paypal,
      title: 'PayPal',
      description: 'Pay securely with your PayPal account.',
      enabled: true,
      fee: 0,
      sandboxMode: true,
      minAmount: 10,
      maxAmount: 50000,
    },
    {
      id: PaymentMethod.wallet,
      title: 'Shop with Wallet',
      description: 'Pay using your combined Affiliate, Referral, Cashback & Store Credit balance.',
      enabled: true,
      fee: 0,
      sandboxMode: false,
      minAmount: 1,
      maxAmount: 100000,
    },
  ];

  for (const gw of gateways) {
    await prisma.paymentGateway.upsert({
      where: { id: gw.id },
      update: {},
      create: gw,
    });
  }

  // 3. Default Fallback Category (protected from deletion)
  await prisma.category.upsert({
    where: { id: 'cat-default' },
    update: {},
    create: {
      id: 'cat-default',
      name: 'Uncategorized',
      slug: 'uncategorized',
      description: 'Default fallback category for products.',
      sortOrder: 999,
      visible: false,
      isDefault: true,
    },
  });

  // 4. Default Global MLM Tiers (Tier 1, 2, 3)
  const mlmLevels = [
    { id: 'mlm-l1', level: 1, type: CommissionValueType.percentage, value: 5, active: true },
    { id: 'mlm-l2', level: 2, type: CommissionValueType.percentage, value: 3, active: true },
    { id: 'mlm-l3', level: 3, type: CommissionValueType.percentage, value: 1.5, active: true },
  ];

  for (const lvl of mlmLevels) {
    await prisma.mlmLevel.upsert({
      where: { level: lvl.level },
      update: {},
      create: lvl,
    });
  }

  // 5. Super Admin User (Argon2id hashed password)
  const adminPasswordHash = await argon2.hash('1234567890', {
    type: argon2.argon2id,
  });

  await prisma.user.upsert({
    where: { id: 'u-admin' },
    update: {
      email: 'webmaster@9-shen.com',
      passwordHash: adminPasswordHash,
      role: UserRole.super_admin,
      status: 'active',
    },
    create: {
      id: 'u-admin',
      name: 'EcoBlueHer Super Admin',
      email: 'webmaster@9-shen.com',
      passwordHash: adminPasswordHash,
      phone: '+212 600 000 000',
      role: UserRole.super_admin,
      status: 'active',
      referralCode: 'ECO-ADMIN',
      affiliateStatus: AffiliateStatus.approved,
      walletBalance: 0,
      programBalances: { affiliate: 0, mlm: 0, cashback: 0 },
    },
  });

  console.log('Seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
