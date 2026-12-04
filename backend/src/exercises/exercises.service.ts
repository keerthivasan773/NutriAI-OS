import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CatalogQueryDto,
  CatalogScopeFilter,
  CreateCustomExerciseDto,
} from './dto/exercises.dto';

@Injectable()
export class ExercisesService {
  constructor(private readonly prisma: PrismaService) {}

  async searchCatalog(userId: string, query: CatalogQueryDto) {
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    const trimmedQ = query.q?.trim();
    const scope = query.scope ?? CatalogScopeFilter.ALL;

    const conditions: Prisma.ExerciseCatalogItemWhereInput[] = [];

    if (scope === CatalogScopeFilter.SYSTEM) {
      conditions.push({ createdByUserId: null });
    } else if (scope === CatalogScopeFilter.CUSTOM) {
      conditions.push({ createdByUserId: userId });
    } else {
      conditions.push({
        OR: [{ createdByUserId: null }, { createdByUserId: userId }],
      });
    }

    if (trimmedQ) {
      conditions.push({
        OR: [
          { name: { contains: trimmedQ, mode: 'insensitive' } },
          { primaryMuscle: { contains: trimmedQ, mode: 'insensitive' } },
          { equipment: { contains: trimmedQ, mode: 'insensitive' } },
          { aliases: { has: trimmedQ } },
        ],
      });
    }

    if (query.muscleGroup?.trim()) {
      const muscle = query.muscleGroup.trim();
      conditions.push({
        OR: [
          { primaryMuscle: { equals: muscle, mode: 'insensitive' } },
          { secondaryMuscles: { has: muscle } },
        ],
      });
    }

    if (query.equipment?.trim()) {
      conditions.push({
        equipment: { equals: query.equipment.trim().toUpperCase(), mode: 'insensitive' },
      });
    }

    if (query.movementPattern) {
      conditions.push({ movementPattern: query.movementPattern });
    }

    if (query.environment) {
      if (query.environment === 'MIXED') {
        conditions.push({
          environment: { hasSome: ['GYM', 'HOME', 'MIXED'] },
        });
      } else {
        conditions.push({
          environment: { hasSome: [query.environment, 'MIXED'] },
        });
      }
    }

    if (query.difficulty) {
      conditions.push({ difficulty: query.difficulty });
    }

    const where: Prisma.ExerciseCatalogItemWhereInput = { AND: conditions };

    const [items, total] = await Promise.all([
      this.prisma.exerciseCatalogItem.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: [
          { createdByUserId: 'desc' },
          { isVerified: 'desc' },
          { name: 'asc' },
        ],
      }),
      this.prisma.exerciseCatalogItem.count({ where }),
    ]);

    return {
      items,
      meta: { total, limit, offset },
    };
  }

  async getById(userId: string, exerciseId: string) {
    const item = await this.prisma.exerciseCatalogItem.findUnique({
      where: { id: exerciseId },
    });

    if (
      !item ||
      (item.createdByUserId !== null && item.createdByUserId !== userId)
    ) {
      throw new NotFoundException('Exercise catalog item not found');
    }

    return item;
  }

  async createCustomExercise(userId: string, dto: CreateCustomExerciseDto) {
    const repMin = dto.defaultRepMin ?? 8;
    const repMax = dto.defaultRepMax ?? 12;

    if (repMax < repMin) {
      throw new BadRequestException(
        'defaultRepMax must be greater than or equal to defaultRepMin',
      );
    }

    const visualCategory =
      dto.movementPattern === 'CARDIO'
        ? 'CARDIO_CONDITIONING'
        : dto.movementPattern === 'CORE'
          ? 'CORE_STABILITY'
          : dto.movementPattern === 'LEGS'
            ? 'LOWER_BODY_SQUAT_HINGE'
            : dto.movementPattern === 'PULL'
              ? 'PULL_UP_ROW'
              : 'DUMBBELL_PRESS';

    return this.prisma.exerciseCatalogItem.create({
      data: {
        seedKey: null,
        createdByUserId: userId,
        name: dto.name.trim(),
        aliases: (dto.aliases ?? []).map((a) => a.trim()).filter(Boolean),
        primaryMuscle: dto.primaryMuscle.trim(),
        secondaryMuscles: (dto.secondaryMuscles ?? [])
          .map((m) => m.trim())
          .filter(Boolean),
        equipment: dto.equipment.trim().toUpperCase(),
        movementPattern: dto.movementPattern,
        visualCategory,
        environment: dto.environment ?? ['GYM', 'MIXED'],
        difficulty: dto.difficulty ?? 'INTERMEDIATE',
        instructions: (dto.instructions ?? [])
          .map((s) => s.trim())
          .filter(Boolean),
        defaultSets: dto.defaultSets ?? 3,
        defaultRepMin: repMin,
        defaultRepMax: repMax,
        defaultRestSeconds: dto.defaultRestSeconds ?? 90,
        isCompound: dto.isCompound ?? false,
        isVerified: false,
      },
    });
  }

  async deleteCustomExercise(userId: string, exerciseId: string) {
    const existing = await this.prisma.exerciseCatalogItem.findUnique({
      where: { id: exerciseId },
    });

    if (!existing) {
      throw new NotFoundException('Custom exercise not found');
    }

    if (existing.createdByUserId === null) {
      throw new ForbiddenException(
        'Global seeded exercise catalog items cannot be deleted',
      );
    }

    if (existing.createdByUserId !== userId) {
      throw new NotFoundException('Custom exercise not found');
    }

    await this.prisma.exerciseCatalogItem.delete({
      where: { id: exerciseId },
    });

    return { deleted: true, id: exerciseId };
  }
}
