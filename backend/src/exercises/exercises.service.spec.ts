import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ExercisesService } from './exercises.service';
import { CatalogScopeFilter, ExerciseMovementPatternDto } from './dto/exercises.dto';

describe('ExercisesService', () => {
  const mockPrisma = {
    exerciseCatalogItem: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
  };

  let service: ExercisesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ExercisesService(mockPrisma as any);
  });

  it('scopes catalog search to global and owned exercises only', async () => {
    mockPrisma.exerciseCatalogItem.findMany.mockResolvedValue([]);
    mockPrisma.exerciseCatalogItem.count.mockResolvedValue(0);

    const res = await service.searchCatalog('user-a', {
      q: 'Squat',
      scope: CatalogScopeFilter.ALL,
      limit: 20,
      offset: 0,
    });

    expect(res.meta).toEqual({ total: 0, limit: 20, offset: 0 });
    expect(mockPrisma.exerciseCatalogItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            { OR: [{ createdByUserId: null }, { createdByUserId: 'user-a' }] },
          ]),
        }),
      }),
    );
  });

  it('blocks access to another user custom exercise in getById', async () => {
    mockPrisma.exerciseCatalogItem.findUnique.mockResolvedValue({
      id: 'ex-1',
      createdByUserId: 'user-b',
    });

    await expect(service.getById('user-a', 'ex-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects custom exercise creation when defaultRepMax < defaultRepMin', async () => {
    await expect(
      service.createCustomExercise('user-a', {
        name: 'Paused Bench',
        primaryMuscle: 'Chest',
        equipment: 'BARBELL',
        movementPattern: ExerciseMovementPatternDto.PUSH,
        defaultRepMin: 10,
        defaultRepMax: 6,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('forbids deleting a global seeded exercise (403)', async () => {
    mockPrisma.exerciseCatalogItem.findUnique.mockResolvedValue({
      id: 'ex-global',
      createdByUserId: null,
    });

    await expect(service.deleteCustomExercise('user-a', 'ex-global')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows owner to delete their own custom exercise', async () => {
    mockPrisma.exerciseCatalogItem.findUnique.mockResolvedValue({
      id: 'ex-custom',
      createdByUserId: 'user-a',
    });
    mockPrisma.exerciseCatalogItem.delete.mockResolvedValue({ id: 'ex-custom' });

    const out = await service.deleteCustomExercise('user-a', 'ex-custom');
    expect(out).toEqual({ deleted: true, id: 'ex-custom' });
  });
});
