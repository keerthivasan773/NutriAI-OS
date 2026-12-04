import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CompleteWorkoutDto,
  CreateExerciseDto,
  ExerciseHistoryQueryDto,
  GenerateWorkoutPlanDto,
  LogWorkoutDto,
  OverloadQueryDto,
  StartWorkoutSessionDto,
  UpdateWorkoutSessionDto,
} from './dto/workout.dto';
import {
  calculateEstimated1RmKg,
  computeBestMetricsForSets,
  estimateWorkoutCaloriesKcal,
  evaluateSessionPersonalRecords,
  normalizeWeightToKg,
  round2,
  UnlockedPersonalRecord,
} from './domain/pr-calculator';
import {
  evaluateProgressiveOverload,
  OverloadSuggestionResult,
} from './domain/progressive-overload';
import { generateWorkoutSplit } from './domain/split-generator';

function parseStrictUtcDate(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    const parsed = new Date(dateStr);
    if (isNaN(parsed.getTime())) {
      throw new BadRequestException('Invalid date format');
    }
    parsed.setUTCHours(0, 0, 0, 0);
    return parsed;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() + 1 !== month ||
    utc.getUTCDate() !== day
  ) {
    throw new BadRequestException('Invalid calendar date');
  }
  return utc;
}

function mapSession(
  session: any,
  extras?: {
    newlyUnlockedPrs?: UnlockedPersonalRecord[];
    isCalorieEstimate?: boolean;
    calorieEstimationMethod?: string;
  },
) {
  return {
    id: session.id,
    workoutId: session.id,
    planDayId: session.planDayId ?? null,
    workoutName: session.name,
    date:
      session.date instanceof Date
        ? session.date.toISOString().split('T')[0]
        : session.date,
    duration: session.duration,
    caloriesBurned: session.caloriesBurned,
    isCalorieEstimate: extras?.isCalorieEstimate ?? true,
    ...(extras?.calorieEstimationMethod
      ? { calorieEstimationMethod: extras.calorieEstimationMethod }
      : {}),
    notes: session.notes ?? null,
    status: session.status,
    completedAt: session.completedAt ? session.completedAt.toISOString() : null,
    exercises: (session.exercises ?? []).map((ex: any) => ({
      id: ex.id,
      catalogItemId: ex.catalogItemId ?? null,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      equipment: ex.equipment,
      movementPattern: ex.movementPattern,
      restSeconds: ex.restSeconds ?? null,
      notes: ex.notes ?? null,
      sets: (ex.sets ?? []).map((s: any) => ({
        id: s.id,
        setNumber: s.setNumber,
        reps: s.reps,
        weight: s.weight,
        rpe: s.rpe ?? null,
        isCompleted: s.isCompleted,
      })),
    })),
    ...(extras?.newlyUnlockedPrs
      ? { newlyUnlockedPrs: extras.newlyUnlockedPrs }
      : {}),
  };
}

@Injectable()
export class WorkoutsService {
  constructor(private readonly prisma: PrismaService) {}

  private buildExerciseCreateData(
    exercises: CreateExerciseDto[],
    weightUnit?: 'KG' | 'LB',
    defaultCompleted = false,
  ) {
    return exercises.map((ex) => ({
      catalogItemId: ex.catalogItemId ?? null,
      name: ex.name.trim(),
      muscleGroup: ex.muscleGroup.trim(),
      equipment: ex.equipment.trim(),
      movementPattern: ex.movementPattern.trim(),
      restSeconds: ex.restSeconds ?? 90,
      notes: ex.notes?.trim() ?? null,
      sets: {
        create: ex.sets.map((s) => ({
          setNumber: s.setNumber,
          reps: s.reps,
          weight: weightUnit
            ? normalizeWeightToKg(s.weight, weightUnit)
            : round2(s.weight),
          rpe: s.rpe ?? null,
          isCompleted: s.isCompleted ?? defaultCompleted,
        })),
      },
    }));
  }

  private async verifyOwnedCatalogIds(
    tx: Prisma.TransactionClient,
    userId: string,
    exercises: CreateExerciseDto[],
  ) {
    const ids = Array.from(
      new Set(
        exercises
          .map((e) => e.catalogItemId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    if (ids.length === 0) return;

    const valid = await tx.exerciseCatalogItem.findMany({
      where: {
        id: { in: ids },
        OR: [{ createdByUserId: null }, { createdByUserId: userId }],
      },
      select: { id: true },
    });
    if (valid.length !== ids.length) {
      throw new BadRequestException(
        'One or more referenced exerciseCatalogId items do not exist or are not accessible',
      );
    }
  }

  private async applyUnlockedPrs(
    tx: Prisma.TransactionClient,
    userId: string,
    session: { id: string; completedAt: Date | null; date: Date; exercises: any[] },
  ): Promise<UnlockedPersonalRecord[]> {
    const names = Array.from(
      new Set(session.exercises.map((e) => String(e.name))),
    );
    if (names.length === 0) return [];

    const existingRecords = await tx.personalRecord.findMany({
      where: {
        userId,
        exerciseName: { in: names },
      },
      select: {
        exerciseName: true,
        recordType: true,
        value: true,
      },
    });

    const unlocked = evaluateSessionPersonalRecords(
      session.exercises.map((ex) => ({
        id: ex.id,
        name: ex.name,
        sets: (ex.sets ?? []).map((s: any) => ({
          reps: s.reps,
          weight: s.weight,
          isCompleted: s.isCompleted,
        })),
      })),
      existingRecords,
    );

    const achievedDate = session.completedAt ?? new Date();
    for (const pr of unlocked) {
      await tx.personalRecord.deleteMany({
        where: {
          userId,
          exerciseName: pr.exerciseName,
          recordType: pr.recordType,
        },
      });
      await tx.personalRecord.create({
        data: {
          userId,
          sessionId: session.id,
          exerciseId: pr.exerciseId,
          exerciseName: pr.exerciseName,
          recordType: pr.recordType,
          value: pr.value,
          unit: pr.unit,
          achievedDate,
        },
      });
    }

    return unlocked;
  }

  // GET /history
  async getHistory(
    userId: string,
    limit: number,
    offset: number,
    startDate?: string,
    endDate?: string,
  ) {
    if (limit < 1 || limit > 100) {
      throw new BadRequestException('limit must be between 1 and 100');
    }
    if (offset < 0) {
      throw new BadRequestException('offset cannot be negative');
    }

    const whereClause: any = { userId };

    if (startDate || endDate) {
      whereClause.date = {};
      let start: Date | null = null;
      let end: Date | null = null;

      if (startDate) {
        start = parseStrictUtcDate(startDate);
        whereClause.date.gte = start;
      }
      if (endDate) {
        end = parseStrictUtcDate(endDate);
        whereClause.date.lte = end;
      }

      if (start && end && start > end) {
        throw new BadRequestException('startDate cannot be after endDate');
      }
    }

    const [workouts, total] = await Promise.all([
      this.prisma.workoutSession.findMany({
        where: whereClause,
        take: limit,
        skip: offset,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: {
          exercises: { include: { sets: { orderBy: { setNumber: 'asc' } } } },
        },
      }),
      this.prisma.workoutSession.count({ where: whereClause }),
    ]);

    return {
      data: workouts.map((w) => mapSession(w)),
      meta: { limit, offset, total },
    };
  }

  // GET /daily
  async getDailyWorkout(userId: string, dateStr: string) {
    if (!dateStr) {
      throw new BadRequestException('date query parameter is required');
    }
    const targetDate = parseStrictUtcDate(dateStr);
    const nextDate = new Date(targetDate);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);

    // Prefer IN_PROGRESS session on this date so user returns directly to active logger
    const sessions = await this.prisma.workoutSession.findMany({
      where: {
        userId,
        date: { gte: targetDate, lt: nextDate },
      },
      include: {
        exercises: { include: { sets: { orderBy: { setNumber: 'asc' } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (sessions.length === 0) {
      throw new NotFoundException('No workout session found for this date');
    }

    const active = sessions.find((s) => s.status === 'IN_PROGRESS') ?? sessions[0];
    return mapSession(active);
  }

  // GET /session/:sessionId
  async getSession(userId: string, sessionId: string) {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id: sessionId },
      include: {
        exercises: { include: { sets: { orderBy: { setNumber: 'asc' } } } },
      },
    });

    if (!session || session.userId !== userId) {
      throw new NotFoundException('Workout session not found');
    }

    return mapSession(session);
  }

  // GET /goals
  async getGoals(userId: string) {
    const goals = await this.prisma.workoutGoal.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return goals.map((g) => ({
      id: g.id,
      title: g.title,
      targetValue: g.targetValue,
      currentValue: g.currentValue,
      unit: g.unit,
    }));
  }

  // POST /sessions/start
  async startSession(userId: string, dto: StartWorkoutSessionDto) {
    const targetDate = dto.date
      ? parseStrictUtcDate(dto.date)
      : parseStrictUtcDate(new Date().toISOString().split('T')[0]);

    return this.prisma.$transaction(async (tx) => {
      let sessionName = dto.name?.trim() || 'Workout Session';
      let planDayId: string | null = null;
      let exercisesInput: CreateExerciseDto[] = [];

      if (dto.planDayId) {
        const planDay = await tx.workoutPlanDay.findFirst({
          where: {
            id: dto.planDayId,
            plan: { userId },
          },
          include: {
            exercises: { orderBy: { orderIndex: 'asc' } },
          },
        });

        if (!planDay) {
          throw new NotFoundException('Workout plan day not found');
        }

        planDayId = planDay.id;
        sessionName = dto.name?.trim() || planDay.name;

        const exerciseNames = planDay.exercises.map((e) => e.exerciseName);
        const recentCompleted = await tx.workoutSession.findMany({
          where: {
            userId,
            status: 'COMPLETED',
            exercises: { some: { name: { in: exerciseNames } } },
          },
          orderBy: { completedAt: 'desc' },
          take: 10,
          include: {
            exercises: {
              where: { name: { in: exerciseNames } },
              include: { sets: { orderBy: { setNumber: 'asc' } } },
            },
          },
        });

        const latestWeightByExercise = new Map<string, number>();
        for (const histSession of recentCompleted) {
          for (const ex of histSession.exercises) {
            const key = ex.name.toLowerCase();
            if (!latestWeightByExercise.has(key)) {
              const completedSets = ex.sets.filter(
                (s) => s.isCompleted && s.weight > 0,
              );
              if (completedSets.length > 0) {
                latestWeightByExercise.set(
                  key,
                  Math.max(...completedSets.map((s) => s.weight)),
                );
              }
            }
          }
        }

        exercisesInput = planDay.exercises.map((pe) => {
          const prevWeight = latestWeightByExercise.get(
            pe.exerciseName.toLowerCase(),
          );
          const prefillWeight = prevWeight ?? 0;
          return {
            catalogItemId: pe.catalogItemId ?? undefined,
            name: pe.exerciseName,
            muscleGroup: pe.muscleGroup,
            equipment: pe.equipment,
            movementPattern: pe.movementPattern,
            restSeconds: pe.restSeconds,
            notes: pe.notes ?? undefined,
            sets: Array.from({ length: pe.targetSets }, (_, idx) => ({
              setNumber: idx + 1,
              reps: pe.repRangeMin,
              weight: prefillWeight,
              rpe: pe.targetRpe ?? undefined,
              isCompleted: false,
            })),
          };
        });
      } else if (dto.exercises && dto.exercises.length > 0) {
        await this.verifyOwnedCatalogIds(tx, userId, dto.exercises);
        exercisesInput = dto.exercises;
      }

      const effectiveWeightUnit = dto.planDayId ? undefined : dto.weightUnit;

      const created = await tx.workoutSession.create({
        data: {
          userId,
          planDayId,
          name: sessionName,
          date: targetDate,
          duration: 1,
          caloriesBurned: 0,
          status: 'IN_PROGRESS',
          exercises:
            exercisesInput.length > 0
              ? {
                  create: this.buildExerciseCreateData(
                    exercisesInput,
                    effectiveWeightUnit,
                    false,
                  ),
                }
              : undefined,
        },
        include: {
          exercises: { include: { sets: { orderBy: { setNumber: 'asc' } } } },
        },
      });

      return mapSession(created, { isCalorieEstimate: true });
    });
  }

  // PATCH /session/:sessionId
  async updateSession(
    userId: string,
    sessionId: string,
    dto: UpdateWorkoutSessionDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.workoutSession.findUnique({
        where: { id: sessionId },
      });

      if (!existing || existing.userId !== userId) {
        throw new NotFoundException('Workout session not found');
      }

      if (existing.status === 'COMPLETED') {
        throw new ConflictException(
          'Completed workout sessions cannot be edited inline',
        );
      }

      await this.verifyOwnedCatalogIds(tx, userId, dto.exercises);

      await tx.exercise.deleteMany({
        where: { sessionId: existing.id },
      });

      const updated = await tx.workoutSession.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.duration !== undefined ? { duration: dto.duration } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
          exercises: {
            create: this.buildExerciseCreateData(
              dto.exercises,
              dto.weightUnit,
              false,
            ),
          },
        },
        include: {
          exercises: { include: { sets: { orderBy: { setNumber: 'asc' } } } },
        },
      });

      return mapSession(updated, { isCalorieEstimate: true });
    });
  }

  // POST /log
  async logWorkout(userId: string, dto: LogWorkoutDto) {
    const parsedDate = parseStrictUtcDate(dto.date);

    return this.prisma.$transaction(async (tx) => {
      if (dto.planDayId) {
        const ownedDay = await tx.workoutPlanDay.findFirst({
          where: { id: dto.planDayId, plan: { userId } },
          select: { id: true },
        });
        if (!ownedDay) {
          throw new NotFoundException('Workout plan day not found');
        }
      }

      await this.verifyOwnedCatalogIds(tx, userId, dto.exercises);

      const profile = await tx.userProfile.findUnique({
        where: { userId },
        select: { currentWeightKg: true },
      });

      const completedSetsCount = dto.exercises.reduce(
        (acc, ex) =>
          acc + ex.sets.filter((s) => s.isCompleted ?? true).length,
        0,
      );
      const hasCardio = dto.exercises.some(
        (e) => e.movementPattern.toUpperCase() === 'CARDIO',
      );

      const calorieEstimate = estimateWorkoutCaloriesKcal({
        durationMinutes: dto.duration,
        bodyWeightKg: profile?.currentWeightKg,
        hasCardio,
        completedSetsCount,
      });

      const resolvedCalories =
        dto.caloriesBurned !== undefined
          ? round2(dto.caloriesBurned)
          : calorieEstimate.caloriesBurned;

      const completedAt = new Date();
      const session = await tx.workoutSession.create({
        data: {
          userId,
          planDayId: dto.planDayId ?? null,
          name: dto.name.trim(),
          date: parsedDate,
          duration: dto.duration,
          caloriesBurned: resolvedCalories,
          notes: dto.notes?.trim() ?? null,
          status: 'COMPLETED',
          completedAt,
          exercises: {
            create: this.buildExerciseCreateData(
              dto.exercises,
              dto.weightUnit,
              true,
            ),
          },
        },
        include: {
          exercises: { include: { sets: { orderBy: { setNumber: 'asc' } } } },
        },
      });

      const newlyUnlockedPrs = await this.applyUnlockedPrs(tx, userId, session);

      return mapSession(session, {
        newlyUnlockedPrs,
        isCalorieEstimate: true,
        calorieEstimationMethod:
          dto.caloriesBurned !== undefined
            ? 'USER_ENTERED_OR_ESTIMATED'
            : calorieEstimate.calorieEstimationMethod,
      });
    });
  }

  // POST /:sessionId/complete
  async completeWorkout(
    userId: string,
    sessionId: string,
    dto?: CompleteWorkoutDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.workoutSession.findUnique({
        where: { id: sessionId },
        include: {
          exercises: { include: { sets: { orderBy: { setNumber: 'asc' } } } },
        },
      });

      if (!existing || existing.userId !== userId) {
        throw new NotFoundException('Workout session not found');
      }

      if (existing.status === 'COMPLETED') {
        throw new ConflictException('Workout session is already completed');
      }

      const completedAt = new Date();
      const elapsedMinutes = Math.max(
        1,
        Math.min(
          600,
          Math.round((completedAt.getTime() - existing.createdAt.getTime()) / 60000),
        ),
      );
      const finalDuration =
        dto?.durationMinutes ??
        (existing.duration > 1 ? existing.duration : elapsedMinutes);

      const profile = await tx.userProfile.findUnique({
        where: { userId },
        select: { currentWeightKg: true },
      });

      const completedSetsCount = existing.exercises.reduce(
        (acc, ex) => acc + ex.sets.filter((s) => s.isCompleted).length,
        0,
      );
      const hasCardio = existing.exercises.some(
        (e) => e.movementPattern.toUpperCase() === 'CARDIO',
      );
      const calorieEstimate = estimateWorkoutCaloriesKcal({
        durationMinutes: finalDuration,
        bodyWeightKg: profile?.currentWeightKg,
        hasCardio,
        completedSetsCount,
      });

      const finalCalories =
        existing.caloriesBurned > 0
          ? existing.caloriesBurned
          : calorieEstimate.caloriesBurned;

      // Atomic conditional transition guards against concurrent double-complete races
      const transition = await tx.workoutSession.updateMany({
        where: {
          id: sessionId,
          userId,
          status: { not: 'COMPLETED' },
        },
        data: {
          status: 'COMPLETED',
          completedAt,
          duration: finalDuration,
          caloriesBurned: finalCalories,
          ...(dto?.notes !== undefined ? { notes: dto.notes.trim() } : {}),
        },
      });

      if (transition.count === 0) {
        throw new ConflictException('Workout session is already completed');
      }

      const updated = await tx.workoutSession.findUniqueOrThrow({
        where: { id: sessionId },
        include: {
          exercises: { include: { sets: { orderBy: { setNumber: 'asc' } } } },
        },
      });

      const newlyUnlockedPrs = await this.applyUnlockedPrs(tx, userId, updated);

      return mapSession(updated, {
        newlyUnlockedPrs,
        isCalorieEstimate: true,
        calorieEstimationMethod: calorieEstimate.calorieEstimationMethod,
      });
    });
  }

  // DELETE /:sessionId
  async deleteSession(userId: string, sessionId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.workoutSession.findUnique({
        where: { id: sessionId },
        include: { exercises: { select: { name: true } } },
      });

      if (!existing || existing.userId !== userId) {
        throw new NotFoundException('Workout session not found');
      }

      const affectedExerciseNames = Array.from(
        new Set(existing.exercises.map((e) => e.name)),
      );

      await tx.workoutSession.delete({ where: { id: sessionId } });

      // Reconcile PersonalRecords from remaining COMPLETED sessions
      if (affectedExerciseNames.length > 0) {
        await tx.personalRecord.deleteMany({
          where: {
            userId,
            exerciseName: { in: affectedExerciseNames },
          },
        });

        const remainingSessions = await tx.workoutSession.findMany({
          where: {
            userId,
            status: 'COMPLETED',
            exercises: { some: { name: { in: affectedExerciseNames } } },
          },
          orderBy: { completedAt: 'asc' },
          include: {
            exercises: {
              where: { name: { in: affectedExerciseNames } },
              include: { sets: true },
            },
          },
        });

        type BestPrCandidate = {
          exerciseName: string;
          recordType: string;
          value: number;
          unit: string;
          achievedDate: Date;
          sessionId: string;
          exerciseId: string;
        };
        const bestByKey = new Map<string, BestPrCandidate>();

        for (const sess of remainingSessions) {
          for (const ex of sess.exercises) {
            const metrics = computeBestMetricsForSets(
              ex.sets.map((s) => ({
                reps: s.reps,
                weight: s.weight,
                isCompleted: s.isCompleted,
              })),
            );
            const achievedDate = sess.completedAt ?? sess.date;
            const candidates: Array<[string, number | null, string]> = [
              ['MAX_WEIGHT', metrics.maxWeightKg, 'kg'],
              ['ESTIMATED_1RM', metrics.bestEstimated1RmKg, 'kg'],
              ['MAX_VOLUME_SET', metrics.maxVolumeSetKg, 'kg*reps'],
            ];

            for (const [recordType, val, unit] of candidates) {
              if (val === null || val <= 0) continue;
              const mapKey = JSON.stringify([ex.name, recordType]);
              const current = bestByKey.get(mapKey);
              if (!current || val > current.value) {
                bestByKey.set(mapKey, {
                  exerciseName: ex.name,
                  recordType,
                  value: val,
                  unit,
                  achievedDate,
                  sessionId: sess.id,
                  exerciseId: ex.id,
                });
              }
            }
          }
        }

        for (const pr of bestByKey.values()) {
          await tx.personalRecord.create({
            data: {
              userId,
              sessionId: pr.sessionId,
              exerciseId: pr.exerciseId,
              exerciseName: pr.exerciseName,
              recordType: pr.recordType,
              value: pr.value,
              unit: pr.unit,
              achievedDate: pr.achievedDate,
            },
          });
        }
      }

      return { deleted: true, id: sessionId };
    });
  }

  // POST /plans/generate
  async generatePlan(userId: string, dto: GenerateWorkoutPlanDto) {
    return this.prisma.$transaction(async (tx) => {
      const [profile, activeGoal, catalog] = await Promise.all([
        tx.userProfile.findUnique({ where: { userId } }),
        tx.transformationGoal.findFirst({
          where: { userId, isActive: true },
          orderBy: { createdAt: 'desc' },
        }),
        tx.exerciseCatalogItem.findMany({
          where: {
            OR: [{ createdByUserId: null }, { createdByUserId: userId }],
          },
          orderBy: { name: 'asc' },
        }),
      ]);

      const environment =
        dto.environment ?? profile?.trainingEnvironment ?? 'GYM';
      const experienceLevel =
        dto.experienceLevel ?? profile?.experienceLevel ?? 'BEGINNER';
      const availableEquipment =
        dto.availableEquipment ?? profile?.availableEquipment ?? [];

      const generated = generateWorkoutSplit({
        splitType: dto.splitType,
        daysPerWeek: dto.daysPerWeek,
        environment,
        experienceLevel,
        availableEquipment,
        goalType: activeGoal?.goalType ?? null,
        planName: dto.name,
        catalog,
        customDays: dto.customDays,
      });

      const shouldActivate = dto.activate !== false;
      if (shouldActivate) {
        await tx.workoutPlan.updateMany({
          where: { userId, isActive: true },
          data: { isActive: false },
        });
      }

      return tx.workoutPlan.create({
        data: {
          userId,
          name: generated.name,
          splitType: generated.splitType,
          daysPerWeek: generated.daysPerWeek,
          environment: generated.environment,
          experienceLevel: generated.experienceLevel,
          isActive: shouldActivate,
          notes: generated.notes,
          days: {
            create: generated.days.map((d) => ({
              dayNumber: d.dayNumber,
              name: d.name,
              focusMuscles: d.focusMuscles,
              estimatedMinutes: d.estimatedMinutes,
              exercises: {
                create: d.exercises.map((ex) => ({
                  catalogItemId: ex.catalogItemId,
                  exerciseName: ex.exerciseName,
                  muscleGroup: ex.muscleGroup,
                  equipment: ex.equipment,
                  movementPattern: ex.movementPattern,
                  orderIndex: ex.orderIndex,
                  targetSets: ex.targetSets,
                  repRangeMin: ex.repRangeMin,
                  repRangeMax: ex.repRangeMax,
                  restSeconds: ex.restSeconds,
                  targetRpe: ex.targetRpe,
                })),
              },
            })),
          },
        },
        include: {
          days: {
            orderBy: { dayNumber: 'asc' },
            include: {
              exercises: {
                orderBy: { orderIndex: 'asc' },
                include: {
                  catalogItem: {
                    select: {
                      instructions: true,
                      visualCategory: true,
                      isCompound: true,
                    },
                  },
                },
              },
            },
          },
        },
      });
    });
  }

  // GET /plans/current
  async getCurrentPlan(userId: string) {
    const [activePlan, savedPlans, latestPlannedSession] = await Promise.all([
      this.prisma.workoutPlan.findFirst({
        where: { userId, isActive: true },
        orderBy: { updatedAt: 'desc' },
        include: {
          days: {
            orderBy: { dayNumber: 'asc' },
            include: {
              exercises: {
                orderBy: { orderIndex: 'asc' },
                include: {
                  catalogItem: {
                    select: {
                      instructions: true,
                      visualCategory: true,
                      isCompound: true,
                    },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.workoutPlan.findMany({
        where: { userId },
        orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
        take: 10,
        select: {
          id: true,
          name: true,
          splitType: true,
          daysPerWeek: true,
          environment: true,
          experienceLevel: true,
          isActive: true,
          createdAt: true,
        },
      }),
      this.prisma.workoutSession.findFirst({
        where: { userId, status: 'COMPLETED', planDayId: { not: null } },
        orderBy: { completedAt: 'desc' },
        select: { planDayId: true },
      }),
    ]);

    let suggestedNextDayId: string | null = null;
    if (activePlan && activePlan.days.length > 0) {
      if (latestPlannedSession?.planDayId) {
        const lastIdx = activePlan.days.findIndex(
          (d) => d.id === latestPlannedSession.planDayId,
        );
        suggestedNextDayId =
          lastIdx >= 0
            ? activePlan.days[(lastIdx + 1) % activePlan.days.length].id
            : activePlan.days[0].id;
      } else {
        suggestedNextDayId = activePlan.days[0].id;
      }
    }

    return {
      activePlan,
      suggestedNextDayId,
      savedPlans,
    };
  }

  // PATCH /plans/:planId/activate
  async activatePlan(userId: string, planId: string) {
    return this.prisma.$transaction(async (tx) => {
      const plan = await tx.workoutPlan.findUnique({
        where: { id: planId },
        select: { id: true, userId: true },
      });

      if (!plan || plan.userId !== userId) {
        throw new NotFoundException('Workout plan not found');
      }

      await tx.workoutPlan.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false },
      });

      return tx.workoutPlan.update({
        where: { id: planId },
        data: { isActive: true },
        include: {
          days: {
            orderBy: { dayNumber: 'asc' },
            include: { exercises: { orderBy: { orderIndex: 'asc' } } },
          },
        },
      });
    });
  }

  // GET /overload-suggestions
  async getOverloadSuggestions(userId: string, query: OverloadQueryDto) {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { experienceLevel: true },
    });

    type TargetExerciseMeta = {
      exerciseName: string;
      catalogItemId: string | null;
      targetRepMin: number;
      targetRepMax: number;
      isCompound: boolean;
    };

    const targets: TargetExerciseMeta[] = [];
    const seen = new Set<string>();

    if (query.planDayId) {
      const day = await this.prisma.workoutPlanDay.findFirst({
        where: { id: query.planDayId, plan: { userId } },
        include: {
          exercises: {
            orderBy: { orderIndex: 'asc' },
            include: { catalogItem: { select: { isCompound: true } } },
          },
        },
      });
      if (!day) {
        throw new NotFoundException('Workout plan day not found');
      }
      for (const ex of day.exercises) {
        const key = ex.exerciseName.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          targets.push({
            exerciseName: ex.exerciseName,
            catalogItemId: ex.catalogItemId ?? null,
            targetRepMin: ex.repRangeMin,
            targetRepMax: ex.repRangeMax,
            isCompound: ex.catalogItem?.isCompound ?? true,
          });
        }
      }
    } else if (query.exerciseNames?.trim()) {
      const requested = query.exerciseNames
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean)
        .slice(0, 20);
      for (const name of requested) {
        const key = name.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          targets.push({
            exerciseName: name,
            catalogItemId: null,
            targetRepMin: 8,
            targetRepMax: 12,
            isCompound: true,
          });
        }
      }
    } else {
      const activePlan = await this.prisma.workoutPlan.findFirst({
        where: { userId, isActive: true },
        include: {
          days: {
            orderBy: { dayNumber: 'asc' },
            include: {
              exercises: {
                orderBy: { orderIndex: 'asc' },
                include: { catalogItem: { select: { isCompound: true } } },
              },
            },
          },
        },
      });
      if (activePlan) {
        for (const day of activePlan.days) {
          for (const ex of day.exercises) {
            const key = ex.exerciseName.toLowerCase();
            if (!seen.has(key)) {
              seen.add(key);
              targets.push({
                exerciseName: ex.exerciseName,
                catalogItemId: ex.catalogItemId ?? null,
                targetRepMin: ex.repRangeMin,
                targetRepMax: ex.repRangeMax,
                isCompound: ex.catalogItem?.isCompound ?? true,
              });
            }
          }
        }
      }
    }

    const recentSessions = await this.prisma.workoutSession.findMany({
      where: { userId, status: 'COMPLETED' },
      orderBy: [{ date: 'desc' }, { completedAt: 'desc' }],
      take: 40,
      include: {
        exercises: { include: { sets: { orderBy: { setNumber: 'asc' } } } },
      },
    });

    // If still no explicit plan targets, populate from recent completed sessions
    if (targets.length === 0) {
      for (const sess of recentSessions) {
        for (const ex of sess.exercises) {
          const key = ex.name.toLowerCase();
          if (!seen.has(key) && targets.length < 15) {
            seen.add(key);
            targets.push({
              exerciseName: ex.name,
              catalogItemId: ex.catalogItemId ?? null,
              targetRepMin: 8,
              targetRepMax: 12,
              isCompound: true,
            });
          }
        }
      }
    }

    const suggestions: OverloadSuggestionResult[] = targets.map((target) => {
      const matchingSessions = recentSessions
        .filter((s) =>
          s.exercises.some(
            (e) => e.name.toLowerCase() === target.exerciseName.toLowerCase(),
          ),
        )
        .map((s) => {
          const matchedExercise = s.exercises.find(
            (e) => e.name.toLowerCase() === target.exerciseName.toLowerCase(),
          )!;
          return {
            sessionId: s.id,
            date: s.date.toISOString().split('T')[0],
            exerciseName: matchedExercise.name,
            catalogItemId: matchedExercise.catalogItemId ?? null,
            sets: matchedExercise.sets.map((st) => ({
              reps: st.reps,
              weight: st.weight,
              rpe: st.rpe ?? null,
              isCompleted: st.isCompleted,
            })),
          };
        });

      return evaluateProgressiveOverload({
        exerciseName: target.exerciseName,
        catalogItemId: target.catalogItemId,
        targetRepMin: target.targetRepMin,
        targetRepMax: target.targetRepMax,
        isCompound: target.isCompound,
        experienceLevel: profile?.experienceLevel ?? null,
        sessions: matchingSessions,
      });
    });

    const completedSessionsCount = recentSessions.length;
    return {
      completedSessionsCount,
      hasSufficientData: suggestions.some(
        (s) => s.action !== 'INSUFFICIENT_HISTORY',
      ),
      suggestions,
    };
  }

  // GET /prs
  async getPersonalRecords(userId: string, exerciseName?: string) {
    const records = await this.prisma.personalRecord.findMany({
      where: {
        userId,
        ...(exerciseName?.trim()
          ? { exerciseName: { equals: exerciseName.trim(), mode: 'insensitive' } }
          : {}),
      },
      orderBy: [{ achievedDate: 'desc' }, { exerciseName: 'asc' }],
    });

    return {
      records: records.map((r) => ({
        id: r.id,
        sessionId: r.sessionId ?? null,
        exerciseId: r.exerciseId,
        exerciseName: r.exerciseName,
        recordType: r.recordType,
        value: r.value,
        unit: r.unit,
        achievedDate: r.achievedDate.toISOString(),
        notes: r.notes ?? null,
      })),
    };
  }

  // GET /exercises/history
  async getExerciseHistory(userId: string, query: ExerciseHistoryQueryDto) {
    const name = query.name.trim();
    const limit = query.limit ?? 20;

    const [sessions, prs] = await Promise.all([
      this.prisma.workoutSession.findMany({
        where: {
          userId,
          status: 'COMPLETED',
          exercises: {
            some: { name: { equals: name, mode: 'insensitive' } },
          },
        },
        orderBy: [{ date: 'asc' }, { completedAt: 'asc' }],
        take: limit,
        include: {
          exercises: {
            where: { name: { equals: name, mode: 'insensitive' } },
            include: { sets: { orderBy: { setNumber: 'asc' } } },
          },
        },
      }),
      this.prisma.personalRecord.findMany({
        where: {
          userId,
          exerciseName: { equals: name, mode: 'insensitive' },
        },
      }),
    ]);

    const history = sessions.map((sess) => {
      const allSets = sess.exercises.flatMap((e) => e.sets);
      const completedSets = allSets.filter((s) => s.isCompleted && s.reps >= 1);
      const metrics = computeBestMetricsForSets(
        allSets.map((s) => ({
          reps: s.reps,
          weight: s.weight,
          isCompleted: s.isCompleted,
        })),
      );
      const totalVolumeKg = round2(
        completedSets.reduce((acc, s) => acc + s.weight * s.reps, 0),
      );
      const rpes = completedSets
        .map((s) => s.rpe)
        .filter((r): r is number => typeof r === 'number' && Number.isFinite(r));
      const avgRpe =
        rpes.length > 0
          ? round2(rpes.reduce((acc, r) => acc + r, 0) / rpes.length)
          : null;

      return {
        sessionId: sess.id,
        date: sess.date.toISOString().split('T')[0],
        workoutName: sess.name,
        topWeightKg: metrics.maxWeightKg,
        totalVolumeKg,
        bestEstimated1RmKg: metrics.bestEstimated1RmKg,
        avgRpe,
        sets: allSets.map((s) => ({
          setNumber: s.setNumber,
          reps: s.reps,
          weightKg: s.weight,
          rpe: s.rpe ?? null,
          isCompleted: s.isCompleted,
          estimated1RmKg: s.isCompleted
            ? calculateEstimated1RmKg(s.weight, s.reps)
            : null,
        })),
      };
    });

    return {
      exerciseName: name,
      hasSufficientData: history.length >= 2,
      sessionsCount: history.length,
      personalRecords: prs.map((r) => ({
        id: r.id,
        recordType: r.recordType,
        value: r.value,
        unit: r.unit,
        achievedDate: r.achievedDate.toISOString(),
      })),
      history,
    };
  }
}
