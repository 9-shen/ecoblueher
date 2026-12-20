import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PayoutMethod, PayoutSource, PayoutStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceService } from './finance.service';

describe('FinanceService — Per-Program Payout Isolation (Phase 5)', () => {
  const createMockPrisma = () => {
    const mock = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      storeSettings: {
        findUnique: jest.fn(),
      },
      payoutRequest: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      walletTransaction: {
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    mock.$transaction.mockImplementation((cb: (tx: typeof mock) => unknown) =>
      cb(mock),
    );
    return mock;
  };

  const mockConfig = { get: jest.fn().mockReturnValue('secret') } as unknown as ConfigService;

  it('rejects cross-program borrowing (strict per-program balance isolation)', async () => {
    const prisma = createMockPrisma();
    const service = new FinanceService(prisma as unknown as PrismaService, mockConfig);

    // User has 500 MAD total, but 0 in affiliate and 500 in mlm
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'u-1',
      name: 'Nadia',
      walletBalance: 500,
      programBalances: { affiliate: 0, mlm: 500, cashback: 0 },
    });
    prisma.storeSettings.findUnique.mockResolvedValueOnce({ affiliateMinPayout: 200 });

    await expect(
      service.requestPayout('u-1', {
        source: PayoutSource.affiliate,
        amount: 200,
        method: PayoutMethod.paypal,
        accountDetails: 'nadia@paypal.com',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('enforces 50 MAD minimum for cashback and 200 MAD minimum for affiliate/mlm', async () => {
    const prisma = createMockPrisma();
    const service = new FinanceService(prisma as unknown as PrismaService, mockConfig);

    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'u-1',
      name: 'Nadia',
      walletBalance: 100,
      programBalances: { affiliate: 0, mlm: 0, cashback: 100 },
    });
    prisma.storeSettings.findUnique.mockResolvedValueOnce({ affiliateMinPayout: 200 });

    await expect(
      service.requestPayout('u-1', {
        source: PayoutSource.cashback,
        amount: 30, // below 50 MAD min
        method: PayoutMethod.paypal,
        accountDetails: 'nadia@paypal.com',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('restores the exact program bucket and walletBalance when a payout is declined', async () => {
    const prisma = createMockPrisma();
    const service = new FinanceService(prisma as unknown as PrismaService, mockConfig);

    prisma.payoutRequest.findUnique.mockResolvedValueOnce({
      id: 'pay-1',
      userId: 'u-1',
      source: PayoutSource.mlm,
      amount: 250,
      status: PayoutStatus.pending,
    });
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'u-1',
      walletBalance: 100,
      programBalances: { affiliate: 100, mlm: 0, cashback: 0 },
    });
    prisma.payoutRequest.update.mockResolvedValueOnce({
      id: 'pay-1',
      status: PayoutStatus.declined,
    });

    await service.updateAdminPayoutStatus('pay-1', {
      status: PayoutStatus.declined,
    });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u-1' },
      data: {
        walletBalance: 350,
        programBalances: { affiliate: 100, mlm: 250, cashback: 0 },
      },
    });
  });
});
