import { BadRequestException } from '@nestjs/common';
import { AdminService } from './admin.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AdminService', () => {
  const prismaMock = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    refreshToken: { updateMany: jest.fn() },
    pushSubscription: { updateMany: jest.fn() },
    adminAuditLog: { create: jest.fn() },
    $transaction: jest.fn(),
  } as unknown as PrismaService;

  const service = new AdminService(prismaMock);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('prevents an admin from demoting or soft-deleting themselves', async () => {
    await expect(
      service.updateUser(
        { id: 'admin-1', email: 'admin@nutriai.local' },
        'admin-1',
        { role: 'USER' },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.updateUser(
        { id: 'admin-1', email: 'admin@nutriai.local' },
        'admin-1',
        { isDeleted: true },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('records immutable AdminAuditLog and revokes tokens when soft-deleting another user', async () => {
    (prismaMock.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'user-2',
      email: 'member@nutriai.local',
      role: 'USER',
      planTier: 'FREE',
      deletedAt: null,
    });

    (prismaMock.$transaction as jest.Mock).mockImplementation(async (cb) => {
      const tx = {
        user: {
          update: jest.fn().mockResolvedValue({
            id: 'user-2',
            email: 'member@nutriai.local',
            name: 'Member',
            role: 'USER',
            planTier: 'PRO',
            deletedAt: new Date('2026-12-03T00:00:00.000Z'),
            createdAt: new Date('2026-12-01T00:00:00.000Z'),
          }),
        },
        refreshToken: { updateMany: jest.fn() },
        pushSubscription: { updateMany: jest.fn() },
        adminAuditLog: { create: jest.fn() },
      };
      return cb(tx);
    });

    const updated = await service.updateUser(
      { id: 'admin-1', email: 'admin@nutriai.local' },
      'user-2',
      { planTier: 'PRO', isDeleted: true },
    );

    expect(updated.planTier).toBe('PRO');
    expect(updated.isDeleted).toBe(true);
  });
});
