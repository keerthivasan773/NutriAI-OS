import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  formatUtcYyyyMmDd,
  parseStrictUtcCalendarDate,
} from '../common/utils/date.util';
import {
  calculateNetDailyActivityBurn,
  computeWearableHash,
  detectTemporalOverlap,
  estimateCardioCalories,
  estimateStepsCalories,
  round2,
} from './domain/activity-dedup';
import {
  CardioHistoryQueryDto,
  LogCardioSessionDto,
  UpsertDailyActivityDto,
} from './dto/activity.dto';

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async getDailyActivity(userId: string, dateStr?: string) {
    const targetDate = parseStrictUtcCalendarDate(dateStr);
    const nextDate = new Date(targetDate);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);

    const [dailyLog, cardioSessions, workoutSessions] = await Promise.all([
      this.prisma.dailyActivityLog.findUnique({
        where: { userId_date: { userId, date: targetDate } },
      }),
      this.prisma.cardioSession.findMany({
        where: { userId, date: targetDate },
        orderBy: { startedAt: 'asc' },
      }),
      this.prisma.workoutSession.findMany({
        where: {
          userId,
          status: 'COMPLETED',
          date: { gte: targetDate, lt: nextDate },
        },
        select: { id: true, caloriesBurned: true },
      }),
    ]);

    const workoutBurn = workoutSessions.reduce(
      (acc, w) => acc + (w.caloriesBurned ?? 0),
      0,
    );
    const burnSummary = calculateNetDailyActivityBurn({
      stepsEstimatedKcal: dailyLog?.estimatedActiveKcal ?? 0,
      includesCardioBurn: dailyLog?.includesCardioBurn ?? false,
      cardioSessions: cardioSessions.map((c) => ({
        caloriesBurned: c.caloriesBurned,
        dedupedFromSessionId: c.dedupedFromSessionId,
      })),
      workoutSessionsBurnedKcal: workoutBurn,
    });

    return {
      date: formatUtcYyyyMmDd(targetDate),
      dailyLog: dailyLog
        ? {
            ...dailyLog,
            date: formatUtcYyyyMmDd(dailyLog.date),
            isCalorieEstimate: true,
          }
        : null,
      cardioSessions: cardioSessions.map((c) => ({
        ...c,
        date: formatUtcYyyyMmDd(c.date),
        startedAt: c.startedAt.toISOString(),
        endedAt: c.endedAt.toISOString(),
      })),
      summary: {
        steps: dailyLog?.steps ?? 0,
        stepGoal: dailyLog?.stepGoal ?? 8000,
        activeMinutes:
          (dailyLog?.activeMinutes ?? 0) +
          cardioSessions.reduce((acc, c) => acc + c.durationMinutes, 0),
        distanceKm: round2(
          (dailyLog?.distanceKm ?? 0) +
            cardioSessions.reduce((acc, c) => acc + (c.distanceKm ?? 0), 0),
        ),
        isCalorieEstimate: true,
        ...burnSummary,
      },
    };
  }

  async upsertDailyActivity(userId: string, dto: UpsertDailyActivityDto) {
    const targetDate = parseStrictUtcCalendarDate(dto.date);
    const source = dto.source ?? 'MANUAL';
    const normalizedHash = dto.externalHash?.trim()
      ? computeWearableHash({
          source,
          externalHash: dto.externalHash.trim(),
        })
      : null;

    await this.prisma.$transaction(async (tx) => {
      if (normalizedHash) {
        const duplicate = await tx.dailyActivityLog.findFirst({
          where: {
            userId,
            externalHash: normalizedHash,
            NOT: { date: targetDate },
          },
        });
        if (duplicate) {
          throw new ConflictException({
            message: 'Activity sync hash already imported for another day',
            code: 'DUPLICATE_ACTIVITY_HASH',
            existingDate: formatUtcYyyyMmDd(duplicate.date),
          });
        }
      }

      const profile = await tx.userProfile.findUnique({
        where: { userId },
        select: { currentWeightKg: true },
      });

      const stepBurn = estimateStepsCalories({
        steps: dto.steps,
        bodyWeightKg: profile?.currentWeightKg,
      });

      const resolvedKcal =
        dto.estimatedActiveKcal !== undefined
          ? round2(dto.estimatedActiveKcal)
          : stepBurn.estimatedActiveKcal;

      const estimatedMins =
        dto.activeMinutes ?? Math.round(dto.steps / 100);
      const estimatedDist =
        dto.distanceKm !== undefined
          ? round2(dto.distanceKm)
          : round2(dto.steps * 0.00075);

      await tx.dailyActivityLog.upsert({
        where: { userId_date: { userId, date: targetDate } },
        update: {
          steps: dto.steps,
          activeMinutes: estimatedMins,
          distanceKm: estimatedDist,
          estimatedActiveKcal: resolvedKcal,
          ...(dto.stepGoal !== undefined ? { stepGoal: dto.stepGoal } : {}),
          ...(dto.includesCardioBurn !== undefined
            ? { includesCardioBurn: dto.includesCardioBurn }
            : {}),
          source,
          ...(normalizedHash !== null ? { externalHash: normalizedHash } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
        },
        create: {
          userId,
          date: targetDate,
          steps: dto.steps,
          activeMinutes: estimatedMins,
          distanceKm: estimatedDist,
          estimatedActiveKcal: resolvedKcal,
          stepGoal: dto.stepGoal ?? 8000,
          includesCardioBurn: dto.includesCardioBurn ?? false,
          source,
          externalHash: normalizedHash,
          notes: dto.notes?.trim() ?? null,
        },
      });
    });

    return this.getDailyActivity(userId, dto.date);
  }

  async logCardioSession(userId: string, dto: LogCardioSessionDto) {
    const startedAt = new Date(dto.startedAt);
    const endedAt = new Date(dto.endedAt);

    if (isNaN(startedAt.getTime()) || isNaN(endedAt.getTime())) {
      throw new BadRequestException('Invalid cardio session timestamps');
    }
    if (endedAt.getTime() <= startedAt.getTime()) {
      throw new BadRequestException('endedAt must be strictly after startedAt');
    }

    const durationMinutes = Math.round(
      (endedAt.getTime() - startedAt.getTime()) / 60000,
    );
    if (durationMinutes < 1 || durationMinutes > 1440) {
      throw new BadRequestException(
        'Cardio duration must be between 1 and 1440 minutes',
      );
    }

    const dateOnlyStr = startedAt.toISOString().split('T')[0];
    const targetDate = parseStrictUtcCalendarDate(dateOnlyStr);
    const source = dto.source ?? 'MANUAL';
    const intensity = dto.intensity ?? 'MODERATE';

    const wearableHash = computeWearableHash({
      source,
      externalHash: dto.externalHash,
      activityType: dto.activityType,
      startedAt,
      durationMinutes,
    });

    return this.prisma.$transaction(async (tx) => {
      if (wearableHash) {
        const existingHash = await tx.cardioSession.findUnique({
          where: { userId_externalHash: { userId, externalHash: wearableHash } },
        });
        if (existingHash) {
          throw new ConflictException({
            message: 'This wearable cardio session has already been imported',
            code: 'DUPLICATE_ACTIVITY_HASH',
            existingSessionId: existingHash.id,
          });
        }
      }

      const dayStart = new Date(targetDate);
      dayStart.setUTCDate(dayStart.getUTCDate() - 1);
      const dayEnd = new Date(targetDate);
      dayEnd.setUTCDate(dayEnd.getUTCDate() + 2);

      const sameWindowSessions = await tx.cardioSession.findMany({
        where: {
          userId,
          startedAt: { lt: endedAt },
          endedAt: { gt: startedAt },
        },
        select: { id: true, startedAt: true, endedAt: true, source: true },
      });

      const overlap = detectTemporalOverlap(
        startedAt,
        endedAt,
        sameWindowSessions,
      );

      if (overlap.hasOverlap && !dto.allowOverlapOverride) {
        throw new ConflictException({
          message: `Cardio session overlaps ${overlap.overlapMinutes} min with an existing session`,
          code: 'CARDIO_WINDOW_OVERLAP',
          conflictingSessionId: overlap.overlappingSessionId,
          overlapMinutes: overlap.overlapMinutes,
        });
      }

      const profile = await tx.userProfile.findUnique({
        where: { userId },
        select: { currentWeightKg: true },
      });

      const estimate = estimateCardioCalories({
        activityType: dto.activityType,
        intensity,
        durationMinutes,
        bodyWeightKg: profile?.currentWeightKg,
      });

      const resolvedCalories =
        dto.caloriesBurnedOverride !== undefined
          ? round2(dto.caloriesBurnedOverride)
          : estimate.caloriesBurned;

      const created = await tx.cardioSession.create({
        data: {
          userId,
          date: targetDate,
          activityType: dto.activityType,
          intensity,
          startedAt,
          endedAt,
          durationMinutes,
          distanceKm:
            dto.distanceKm !== undefined ? round2(dto.distanceKm) : null,
          avgHeartRateBpm: dto.avgHeartRateBpm ?? null,
          metValue: estimate.metValue,
          caloriesBurned: resolvedCalories,
          isCalorieEstimate: true,
          source,
          externalHash: wearableHash,
          dedupedFromSessionId: overlap.hasOverlap
            ? overlap.overlappingSessionId
            : null,
          notes: dto.notes?.trim() ?? null,
        },
      });

      return {
        session: {
          ...created,
          date: formatUtcYyyyMmDd(created.date),
          startedAt: created.startedAt.toISOString(),
          endedAt: created.endedAt.toISOString(),
        },
        dedupStatus: overlap.hasOverlap ? 'OVERLAP_WARNED' : 'UNIQUE',
        overlapWarning: overlap.hasOverlap
          ? `Overlapped ${overlap.overlapMinutes}m with prior session ${overlap.overlappingSessionId} (explicitly overridden)`
          : null,
        usedReferenceWeightFallback: estimate.usedReferenceWeightFallback,
      };
    });
  }

  async getCardioHistory(userId: string, query: CardioHistoryQueryDto) {
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;

    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (query.startDate) {
      dateFilter.gte = parseStrictUtcCalendarDate(query.startDate);
    }
    if (query.endDate) {
      dateFilter.lte = parseStrictUtcCalendarDate(query.endDate);
    }

    const where = {
      userId,
      ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.cardioSession.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { startedAt: 'desc' },
      }),
      this.prisma.cardioSession.count({ where }),
    ]);

    return {
      items: items.map((c) => ({
        ...c,
        date: formatUtcYyyyMmDd(c.date),
        startedAt: c.startedAt.toISOString(),
        endedAt: c.endedAt.toISOString(),
      })),
      meta: { total, limit, offset },
    };
  }

  async deleteCardioSession(userId: string, sessionId: string) {
    const existing = await this.prisma.cardioSession.findUnique({
      where: { id: sessionId },
      select: { id: true, userId: true },
    });

    if (!existing || existing.userId !== userId) {
      throw new NotFoundException('Cardio session not found');
    }

    await this.prisma.cardioSession.delete({ where: { id: sessionId } });
    return { deleted: true, id: sessionId };
  }

  async getActivitySummary(
    userId: string,
    range: '7d' | '30d' = '7d',
    endDateStr?: string,
  ) {
    const days = range === '30d' ? 30 : 7;
    const endDate = parseStrictUtcCalendarDate(endDateStr);
    const startDate = new Date(endDate);
    startDate.setUTCDate(startDate.getUTCDate() - (days - 1));

    const [dailyLogs, cardioSessions] = await Promise.all([
      this.prisma.dailyActivityLog.findMany({
        where: { userId, date: { gte: startDate, lte: endDate } },
        orderBy: { date: 'asc' },
      }),
      this.prisma.cardioSession.findMany({
        where: { userId, date: { gte: startDate, lte: endDate } },
        orderBy: { date: 'asc' },
      }),
    ]);

    const cardioByDate = new Map<string, typeof cardioSessions>();
    for (const c of cardioSessions) {
      const key = formatUtcYyyyMmDd(c.date);
      const list = cardioByDate.get(key) ?? [];
      list.push(c);
      cardioByDate.set(key, list);
    }

    const dailyMap = new Map<
      string,
      { steps: number; activeMinutes: number; estimatedActiveKcal: number }
    >();

    for (const d of dailyLogs) {
      const key = formatUtcYyyyMmDd(d.date);
      const dayCardio = cardioByDate.get(key) ?? [];
      const burn = calculateNetDailyActivityBurn({
        stepsEstimatedKcal: d.estimatedActiveKcal,
        includesCardioBurn: d.includesCardioBurn,
        cardioSessions: dayCardio.map((c) => ({
          caloriesBurned: c.caloriesBurned,
          dedupedFromSessionId: c.dedupedFromSessionId,
        })),
        workoutSessionsBurnedKcal: 0,
      });
      dailyMap.set(key, {
        steps: d.steps,
        activeMinutes:
          d.activeMinutes +
          dayCardio.reduce((acc, c) => acc + c.durationMinutes, 0),
        estimatedActiveKcal: burn.deduplicatedActiveCalories,
      });
    }

    for (const [key, dayCardio] of cardioByDate.entries()) {
      if (!dailyMap.has(key)) {
        dailyMap.set(key, {
          steps: 0,
          activeMinutes: dayCardio.reduce((acc, c) => acc + c.durationMinutes, 0),
          estimatedActiveKcal: Math.round(
            dayCardio.reduce((acc, c) => acc + c.caloriesBurned, 0),
          ),
        });
      }
    }

    const dailySeries = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, vals]) => ({ date, ...vals }));

    const daysLogged = dailySeries.length;
    const hasSufficientData = daysLogged >= 2;

    const averages = hasSufficientData
      ? {
          steps: Math.round(
            dailySeries.reduce((acc, d) => acc + d.steps, 0) / daysLogged,
          ),
          activeMinutes: Math.round(
            dailySeries.reduce((acc, d) => acc + d.activeMinutes, 0) /
              daysLogged,
          ),
          activeKcal: Math.round(
            dailySeries.reduce((acc, d) => acc + d.estimatedActiveKcal, 0) /
              daysLogged,
          ),
        }
      : null;

    return {
      range,
      daysLogged,
      hasSufficientData,
      isCalorieEstimate: true,
      averages,
      dailySeries,
    };
  }
}
