import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EXERCISE_CATALOG_SEED } from './data/exercise-catalog.seed';

@Injectable()
export class ExercisesSeedService implements OnModuleInit {
  private readonly logger = new Logger(ExercisesSeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    if (
      process.env.NODE_ENV === 'test' ||
      process.env.AUTO_SEED_EXERCISE_CATALOG === 'false'
    ) {
      return;
    }

    try {
      await this.seedExerciseCatalog();
    } catch (error) {
      this.logger.error(
        'Exercise catalog seed failed during module initialization',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async seedExerciseCatalog(): Promise<number> {
    let seededCount = 0;

    for (const item of EXERCISE_CATALOG_SEED) {
      const payload = {
        createdByUserId: null,
        name: item.name,
        aliases: item.aliases,
        primaryMuscle: item.primaryMuscle,
        secondaryMuscles: item.secondaryMuscles,
        equipment: item.equipment,
        movementPattern: item.movementPattern,
        visualCategory: item.visualCategory,
        environment: [...item.environment],
        difficulty: item.difficulty,
        instructions: item.instructions,
        defaultSets: item.defaultSets,
        defaultRepMin: item.defaultRepMin,
        defaultRepMax: item.defaultRepMax,
        defaultRestSeconds: item.defaultRestSeconds,
        isCompound: item.isCompound,
        isVerified: item.isVerified,
      };

      await this.prisma.exerciseCatalogItem.upsert({
        where: { seedKey: item.seedKey },
        update: payload,
        create: {
          seedKey: item.seedKey,
          ...payload,
        },
      });
      seededCount += 1;
    }

    this.logger.log(
      `Seeded/verified ${seededCount} global exercise catalog items`,
    );
    return seededCount;
  }
}
