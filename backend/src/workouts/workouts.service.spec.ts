import { ConflictException, NotFoundException } from '@nestjs/common';
import { WorkoutsService } from './workouts.service';

describe('WorkoutsService', () => {
  const mockPrisma = {
    $transaction: jest.fn(),
    workoutSession: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    workoutGoal: {
      findMany: jest.fn(),
    },
    workoutPlan: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    personalRecord: {
      findMany: jest.fn(),
    },
  };

  let service: WorkoutsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new WorkoutsService(mockPrisma as any);
  });

  it('throws NotFoundException when session belongs to another user', async () => {
    mockPrisma.workoutSession.findUnique.mockResolvedValue({
      id: 'sess-1',
      userId: 'other-user',
      exercises: [],
    });

    await expect(service.getSession('user-a', 'sess-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('throws ConflictException when completing an already COMPLETED session', async () => {
    mockPrisma.$transaction.mockImplementation(async (cb: any) =>
      cb({
        workoutSession: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'sess-1',
            userId: 'user-a',
            status: 'COMPLETED',
            exercises: [],
          }),
        },
      }),
    );

    await expect(service.completeWorkout('user-a', 'sess-1')).rejects.toThrow(
      ConflictException,
    );
  });

  it('reconciles personal records cleanly when deleting a completed session', async () => {
    const deletePrMock = jest.fn().mockResolvedValue({ count: 1 });
    const createPrMock = jest.fn().mockResolvedValue({});
    const deleteSessMock = jest.fn().mockResolvedValue({ id: 'sess-2' });

    mockPrisma.$transaction.mockImplementation(async (cb: any) =>
      cb({
        workoutSession: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'sess-2',
            userId: 'user-a',
            exercises: [{ name: 'Barbell Bench Press' }],
          }),
          delete: deleteSessMock,
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'sess-1',
              date: new Date('2026-11-28T00:00:00Z'),
              completedAt: new Date('2026-11-28T10:00:00Z'),
              exercises: [
                {
                  id: 'ex-1',
                  name: 'Barbell Bench Press',
                  sets: [{ reps: 5, weight: 70, isCompleted: true }],
                },
              ],
            },
          ]),
        },
        personalRecord: {
          deleteMany: deletePrMock,
          create: createPrMock,
        },
      }),
    );

    const res = await service.deleteSession('user-a', 'sess-2');
    expect(res).toEqual({ deleted: true, id: 'sess-2' });
    expect(deleteSessMock).toHaveBeenCalledWith({ where: { id: 'sess-2' } });
    expect(deletePrMock).toHaveBeenCalled();
    expect(createPrMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          exerciseName: 'Barbell Bench Press',
          recordType: 'MAX_WEIGHT',
          value: 70,
        }),
      }),
    );
  });
});
