import { BadRequestException, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

describe('UsersService (Phase 2 Invariants)', () => {
  const createMockPrisma = () => {
    const mock = {
      user: {
        findUnique: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
      userPayoutPreference: {
        upsert: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    mock.$transaction.mockImplementation((cb: (tx: typeof mock) => unknown) =>
      cb(mock),
    );
    return mock;
  };

  it('rejects self-sponsoring and circular sponsor chains', async () => {
    const prisma = createMockPrisma();
    const service = new UsersService(prisma as unknown as PrismaService);

    // Direct self-sponsor
    await expect(service.wouldCreateSponsorCycle('u-1', 'u-1')).resolves.toBe(true);

    // Cycle: u-1 -> u-2 -> u-3 -> u-1
    prisma.user.findUnique
      .mockResolvedValueOnce({ sponsorId: 'u-3' }) // u-2's sponsor is u-3
      .mockResolvedValueOnce({ sponsorId: 'u-1' }); // u-3's sponsor is u-1

    await expect(service.wouldCreateSponsorCycle('u-1', 'u-2')).resolves.toBe(true);
  });

  it('allows non-cyclic sponsor chains', async () => {
    const prisma = createMockPrisma();
    const service = new UsersService(prisma as unknown as PrismaService);

    prisma.user.findUnique
      .mockResolvedValueOnce({ sponsorId: 'u-root' })
      .mockResolvedValueOnce({ sponsorId: null });

    await expect(service.wouldCreateSponsorCycle('u-child', 'u-parent')).resolves.toBe(
      false,
    );
  });

  it('blocks deleting own account or last active super_admin', async () => {
    const prisma = createMockPrisma();
    const service = new UsersService(prisma as unknown as PrismaService);

    await expect(service.adminDeleteCustomer('u-admin', 'u-admin')).rejects.toThrow(
      BadRequestException,
    );

    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'u-admin',
      role: UserRole.super_admin,
      status: 'active',
      sponsorId: null,
    });
    prisma.user.count.mockResolvedValueOnce(1);

    await expect(service.adminDeleteCustomer('u-admin', 'u-other')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('safely deletes a customer and re-links direct downlines to deleted user upline', async () => {
    const prisma = createMockPrisma();
    const service = new UsersService(prisma as unknown as PrismaService);

    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'u-mid',
      role: UserRole.customer,
      status: 'active',
      sponsorId: 'u-top',
    });
    prisma.user.updateMany.mockResolvedValueOnce({ count: 3 });
    prisma.user.delete.mockResolvedValueOnce({ id: 'u-mid' });

    const res = await service.adminDeleteCustomer('u-mid', 'u-admin');
    expect(res).toEqual({ deleted: true, id: 'u-mid', relinkedDownlines: 3 });
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { sponsorId: 'u-mid' },
      data: { sponsorId: 'u-top' },
    });
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 'u-mid' } });
  });

  it('throws NotFoundException when deleting unknown user', async () => {
    const prisma = createMockPrisma();
    const service = new UsersService(prisma as unknown as PrismaService);

    prisma.user.findUnique.mockResolvedValueOnce(null);

    await expect(service.adminDeleteCustomer('u-missing', 'u-admin')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('validates payout preference fields per method', async () => {
    const prisma = createMockPrisma();
    const service = new UsersService(prisma as unknown as PrismaService);

    await expect(
      service.upsertMyPayoutPreference('u-1', { method: 'paypal' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.upsertMyPayoutPreference('u-1', {
        method: 'wire_transfer',
        bankName: 'Attijariwafa',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
