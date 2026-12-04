import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  formatUtcYyyyMmDd,
  parseStrictUtcCalendarDate,
} from '../common/utils/date.util';
import { ToggleHabitDto } from './dto/habits.dto';

export interface CoreHabitDefinition {
  habitKey: string;
  label: string;
  targetValue: number | null;
  unit: string | null;
}

export const CORE_HABIT_DEFAULTS: CoreHabitDefinition[] = [
  {
    habitKey: 'hydration_target',
    label: 'Hit Hydration Goal',
    targetValue: 2500,
    unit: 'ml',
  },
  {
    habitKey: 'protein_target',
    label: 'Hit Daily Protein Target',
    targetValue: null,
    unit: 'g',
  },
  {
    habitKey: 'steps_8k',
    label: '8,000+ Daily Steps',
    targetValue: 8000,
    unit: 'steps',
  },
  {
    habitKey: 'sleep_7h',
    label: '7+ Hours Sleep',
    targetValue: 7,
    unit: 'hrs',
  },
];

@Injectable()
export class HabitsService {
  constructor(private readonly prisma: PrismaService) {}

  private computeStreakEndingAt(
    completedDatesDesc: string[],
    anchorDateStr: string,
  ): number {
    const completedSet = new Set(completedDatesDesc);
    const anchorMs = parseStrictUtcCalendarDate(anchorDateStr).getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    // Count consecutive days including today, or starting yesterday if today not ticked yet
    let offsetDays = completedSet.has(anchorDateStr) ? 0 : 1;
    let streak = 0;

    while (offsetDays < 365) {
      const checkStr = formatUtcYyyyMmDd(
        new Date(anchorMs - offsetDays * dayMs),
      );
      if (!completedSet.has(checkStr)) break;
      streak += 1;
      offsetDays += 1;
    }

    return streak;
  }

  private buildEncouragement(completedCount: number, totalCount: number): string {
    if (totalCount === 0 || completedCount === 0) {
      return 'Fresh start today — completing even one small habit builds lasting momentum.';
    }
    if (completedCount === totalCount) {
      return 'All core habits checked off today — steady consistency drives long-term results.';
    }
    return `${completedCount} of ${totalCount} habits complete today — keep moving forward at your own pace.`;
  }

  async getDailyHabits(userId: string, dateStr?: string) {
    const targetDate = parseStrictUtcCalendarDate(dateStr);
    const targetStr = formatUtcYyyyMmDd(targetDate);

    const lookbackStart = new Date(targetDate);
    lookbackStart.setUTCDate(lookbackStart.getUTCDate() - 366);

    const logsInWindow = await this.prisma.habitLog.findMany({
      where: {
        userId,
        date: { gte: lookbackStart, lte: targetDate },
      },
      orderBy: { date: 'desc' },
    });

    const todayLogs = logsInWindow.filter(
      (l) => formatUtcYyyyMmDd(l.date) === targetStr,
    );
    const todayByKey = new Map(todayLogs.map((l) => [l.habitKey, l]));

    // Combine core starter habits with any custom habits user previously logged
    const knownDefs = new Map<string, CoreHabitDefinition>();
    for (const def of CORE_HABIT_DEFAULTS) {
      knownDefs.set(def.habitKey, def);
    }
    for (const l of logsInWindow) {
      if (!knownDefs.has(l.habitKey)) {
        knownDefs.set(l.habitKey, {
          habitKey: l.habitKey,
          label: l.label,
          targetValue: l.targetValue,
          unit: l.unit,
        });
      }
    }

    const completedDatesByKey = new Map<string, string[]>();
    for (const l of logsInWindow) {
      if (!l.completed) continue;
      const list = completedDatesByKey.get(l.habitKey) ?? [];
      list.push(formatUtcYyyyMmDd(l.date));
      completedDatesByKey.set(l.habitKey, list);
    }

    const habits = Array.from(knownDefs.values()).map((def) => {
      const existing = todayByKey.get(def.habitKey);
      const datesCompleted = completedDatesByKey.get(def.habitKey) ?? [];
      const currentStreakDays = this.computeStreakEndingAt(
        datesCompleted,
        targetStr,
      );

      return {
        id: existing?.id ?? null,
        habitKey: def.habitKey,
        label: existing?.label ?? def.label,
        targetValue: existing?.targetValue ?? def.targetValue,
        actualValue: existing?.actualValue ?? null,
        unit: existing?.unit ?? def.unit,
        completed: existing?.completed ?? false,
        completedAt: existing?.completedAt
          ? existing.completedAt.toISOString()
          : null,
        currentStreakDays,
        notes: existing?.notes ?? null,
      };
    });

    const completedCount = habits.filter((h) => h.completed).length;
    const totalCount = habits.length;
    const completionPct =
      totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    return {
      date: targetStr,
      completedCount,
      totalCount,
      completionPct,
      encouragementMessage: this.buildEncouragement(completedCount, totalCount),
      habits,
    };
  }

  async toggleHabit(userId: string, dto: ToggleHabitDto) {
    const targetDate = parseStrictUtcCalendarDate(dto.date);
    const completedAt = dto.completed ? new Date() : null;

    await this.prisma.habitLog.upsert({
      where: {
        userId_date_habitKey: {
          userId,
          date: targetDate,
          habitKey: dto.habitKey,
        },
      },
      update: {
        label: dto.label.trim(),
        completed: dto.completed,
        completedAt,
        ...(dto.targetValue !== undefined
          ? { targetValue: dto.targetValue }
          : {}),
        ...(dto.actualValue !== undefined
          ? { actualValue: dto.actualValue }
          : {}),
        ...(dto.unit !== undefined ? { unit: dto.unit.trim() } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
      },
      create: {
        userId,
        date: targetDate,
        habitKey: dto.habitKey,
        label: dto.label.trim(),
        completed: dto.completed,
        completedAt,
        targetValue: dto.targetValue ?? null,
        actualValue: dto.actualValue ?? null,
        unit: dto.unit?.trim() ?? null,
        notes: dto.notes?.trim() ?? null,
      },
    });

    return this.getDailyHabits(userId, dto.date);
  }

  async getHabitSummary(userId: string, range: '7d' | '30d' = '7d') {
    const days = range === '30d' ? 30 : 7;
    const endDate = parseStrictUtcCalendarDate();
    const startDate = new Date(endDate);
    startDate.setUTCDate(startDate.getUTCDate() - (days - 1));

    const logs = await this.prisma.habitLog.findMany({
      where: { userId, date: { gte: startDate, lte: endDate } },
      orderBy: { date: 'asc' },
    });

    const distinctDates = new Set(logs.map((l) => formatUtcYyyyMmDd(l.date)));
    const trackedDays = distinctDates.size;
    const hasSufficientData = trackedDays >= 2;

    const totalCompleted = logs.filter((l) => l.completed).length;
    const overallAdherencePct =
      logs.length > 0 ? Math.round((totalCompleted / logs.length) * 100) : null;

    return {
      range,
      trackedDays,
      hasSufficientData,
      overallAdherencePct: hasSufficientData ? overallAdherencePct : null,
      encouragementMessage:
        'Consistency is built across weeks, not perfection on a single day.',
    };
  }

  async deleteHabitLog(userId: string, habitLogId: string) {
    const existing = await this.prisma.habitLog.findUnique({
      where: { id: habitLogId },
      select: { id: true, userId: true },
    });
    if (!existing || existing.userId !== userId) {
      throw new NotFoundException('Habit log not found');
    }

    await this.prisma.habitLog.delete({ where: { id: habitLogId } });
    return { deleted: true, id: habitLogId };
  }
}
