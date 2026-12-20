import { Prisma } from '@prisma/client';

/**
 * Explicit Prisma select that NEVER includes passwordHash.
 * Use across AuthModule and UsersModule to guarantee transport sanitization.
 */
export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  referralCode: true,
  sponsorId: true,
  affiliateStatus: true,
  affiliateCommissionOverride: true,
  affiliateCommissionType: true,
  walletBalance: true,
  programBalances: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export const SAFE_USER_DETAIL_SELECT = {
  ...SAFE_USER_SELECT,
  addresses: true,
  payoutPreference: true,
  sponsor: {
    select: {
      id: true,
      name: true,
      email: true,
      referralCode: true,
    },
  },
} satisfies Prisma.UserSelect;
