import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  formatUtcYyyyMmDd,
  parseStrictUtcCalendarDate,
} from '../common/utils/date.util';
import {
  evaluateRecoveryAndInjuryTriage,
  RECOVERY_NON_CLINICAL_DISCLAIMER,
} from './domain/recovery-triage';
import { ReportInjuryDto, UpsertRecoveryLogDto } from './dto/recovery.dto';

function mapRecoveryRow(row: any) {
  return {
    id: row.id,
    date: formatUtcYyyyMmDd(row.date),
    sleepHours: row.sleepHours,
    sleepQuality: row.sleepQuality,
    sorenessScore: row.sorenessScore,
    stressScore: row.stressScore,
    energyScore: row.energyScore,
    restingHeartRateBpm: row.restingHeartRateBpm ?? null,
    painAreas: row.painAreas ?? [],
    painSeverity: row.painSeverity ?? null,
    sharpPain: row.sharpPain ?? false,
    readinessScore: row.readinessScore,
    recommendation: row.recommendation,
    movementGuidance: row.movementGuidance ?? [],
    requiresMedicalAttention: row.requiresMedicalAttention ?? false,
    disclaimer: row.disclaimer || RECOVERY_NON_CLINICAL_DISCLAIMER,
    isClinicalDiagnostic: false as const,
    notes: row.notes ?? null,
  };
}

@Injectable()
export class RecoveryService {
  constructor(private readonly prisma: PrismaService) {}

  async getDailyRecovery(userId: string, dateStr?: string) {
    const targetDate = parseStrictUtcCalendarDate(dateStr);
    const [log, profile] = await Promise.all([
      this.prisma.sleepRecoveryLog.findUnique({
        where: { userId_date: { userId, date: targetDate } },
      }),
      this.prisma.userProfile.findUnique({
        where: { userId },
        select: { sleepTargetHours: true },
      }),
    ]);

    return {
      date: formatUtcYyyyMmDd(targetDate),
      sleepTargetHours: profile?.sleepTargetHours ?? 7.5,
      log: log ? mapRecoveryRow(log) : null,
      disclaimer: RECOVERY_NON_CLINICAL_DISCLAIMER,
      isClinicalDiagnostic: false as const,
    };
  }

  async getRecoveryLogs(
    userId: string,
    range: '7d' | '30d' = '7d',
    dateStr?: string,
  ) {
    if (dateStr) {
      return this.getDailyRecovery(userId, dateStr);
    }

    const days = range === '30d' ? 30 : 7;
    const endDate = parseStrictUtcCalendarDate();
    const startDate = new Date(endDate);
    startDate.setUTCDate(startDate.getUTCDate() - (days - 1));

    const logs = await this.prisma.sleepRecoveryLog.findMany({
      where: { userId, date: { gte: startDate, lte: endDate } },
      orderBy: { date: 'desc' },
    });

    const daysLogged = logs.length;
    const hasSufficientData = daysLogged >= 2;
    const avgReadinessScore = hasSufficientData
      ? Math.round(
          logs.reduce((acc, l) => acc + l.readinessScore, 0) / daysLogged,
        )
      : null;
    const avgSleepHours = hasSufficientData
      ? Math.round(
          (logs.reduce((acc, l) => acc + l.sleepHours, 0) / daysLogged) * 10,
        ) / 10
      : null;

    const activeInjury = logs.find(
      (l) => (l.painAreas?.length ?? 0) > 0 && (l.painSeverity ?? 0) >= 4,
    );

    return {
      range,
      daysLogged,
      hasSufficientData,
      avgReadinessScore,
      avgSleepHours,
      activeInjuryWarning: activeInjury ? mapRecoveryRow(activeInjury) : null,
      logs: logs.map(mapRecoveryRow),
      disclaimer: RECOVERY_NON_CLINICAL_DISCLAIMER,
      isClinicalDiagnostic: false as const,
    };
  }

  async upsertRecoveryLog(userId: string, dto: UpsertRecoveryLogDto) {
    const targetDate = parseStrictUtcCalendarDate(dto.date);
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { sleepTargetHours: true },
    });

    const triage = evaluateRecoveryAndInjuryTriage({
      sleepHours: dto.sleepHours,
      sleepTargetHours: profile?.sleepTargetHours ?? 7.5,
      sleepQuality: dto.sleepQuality,
      sorenessScore: dto.sorenessScore,
      stressScore: dto.stressScore,
      energyScore: dto.energyScore,
      painAreas: dto.painAreas,
      painSeverity: dto.painSeverity,
      sharpPain: dto.sharpPain,
    });

    const cleanAreas = (dto.painAreas ?? [])
      .map((a) => a.trim().toUpperCase())
      .filter(Boolean);

    const saved = await this.prisma.sleepRecoveryLog.upsert({
      where: { userId_date: { userId, date: targetDate } },
      update: {
        sleepHours: dto.sleepHours,
        sleepQuality: dto.sleepQuality,
        sorenessScore: dto.sorenessScore,
        stressScore: dto.stressScore,
        energyScore: dto.energyScore,
        restingHeartRateBpm: dto.restingHeartRateBpm ?? null,
        painAreas: cleanAreas,
        painSeverity: cleanAreas.length > 0 ? (dto.painSeverity ?? 4) : null,
        sharpPain: cleanAreas.length > 0 ? Boolean(dto.sharpPain) : false,
        readinessScore: triage.readinessScore,
        recommendation: triage.recommendation,
        movementGuidance: triage.movementGuidance as unknown as Prisma.InputJsonValue,
        requiresMedicalAttention: triage.requiresMedicalAttention,
        disclaimer: triage.disclaimer,
        notes: dto.notes?.trim() ?? null,
      },
      create: {
        userId,
        date: targetDate,
        sleepHours: dto.sleepHours,
        sleepQuality: dto.sleepQuality,
        sorenessScore: dto.sorenessScore,
        stressScore: dto.stressScore,
        energyScore: dto.energyScore,
        restingHeartRateBpm: dto.restingHeartRateBpm ?? null,
        painAreas: cleanAreas,
        painSeverity: cleanAreas.length > 0 ? (dto.painSeverity ?? 4) : null,
        sharpPain: cleanAreas.length > 0 ? Boolean(dto.sharpPain) : false,
        readinessScore: triage.readinessScore,
        recommendation: triage.recommendation,
        movementGuidance: triage.movementGuidance as unknown as Prisma.InputJsonValue,
        requiresMedicalAttention: triage.requiresMedicalAttention,
        disclaimer: triage.disclaimer,
        notes: dto.notes?.trim() ?? null,
      },
    });

    return mapRecoveryRow(saved);
  }

  async reportInjury(userId: string, dto: ReportInjuryDto) {
    const targetDate = parseStrictUtcCalendarDate(dto.date);
    const existing = await this.prisma.sleepRecoveryLog.findUnique({
      where: { userId_date: { userId, date: targetDate } },
    });

    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { sleepTargetHours: true },
    });

    const baseSleepHours = existing?.sleepHours ?? (profile?.sleepTargetHours ?? 7.0);
    const baseSleepQuality = existing?.sleepQuality ?? 3;
    const baseSoreness = existing?.sorenessScore ?? 4;
    const baseStress = existing?.stressScore ?? 3;
    const baseEnergy = existing?.energyScore ?? 3;

    const mergedAreas = Array.from(
      new Set(dto.painAreas.map((a) => a.trim().toUpperCase()).filter(Boolean)),
    );

    const triage = evaluateRecoveryAndInjuryTriage({
      sleepHours: baseSleepHours,
      sleepTargetHours: profile?.sleepTargetHours ?? 7.5,
      sleepQuality: baseSleepQuality,
      sorenessScore: baseSoreness,
      stressScore: baseStress,
      energyScore: baseEnergy,
      painAreas: mergedAreas,
      painSeverity: dto.painSeverity,
      sharpPain: dto.sharpPain,
    });

    const saved = await this.prisma.sleepRecoveryLog.upsert({
      where: { userId_date: { userId, date: targetDate } },
      update: {
        painAreas: mergedAreas,
        painSeverity: dto.painSeverity,
        sharpPain: Boolean(dto.sharpPain),
        readinessScore: triage.readinessScore,
        recommendation: triage.recommendation,
        movementGuidance: triage.movementGuidance as unknown as Prisma.InputJsonValue,
        requiresMedicalAttention: triage.requiresMedicalAttention,
        disclaimer: triage.disclaimer,
        ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
      },
      create: {
        userId,
        date: targetDate,
        sleepHours: baseSleepHours,
        sleepQuality: baseSleepQuality,
        sorenessScore: baseSoreness,
        stressScore: baseStress,
        energyScore: baseEnergy,
        painAreas: mergedAreas,
        painSeverity: dto.painSeverity,
        sharpPain: Boolean(dto.sharpPain),
        readinessScore: triage.readinessScore,
        recommendation: triage.recommendation,
        movementGuidance: triage.movementGuidance as unknown as Prisma.InputJsonValue,
        requiresMedicalAttention: triage.requiresMedicalAttention,
        disclaimer: triage.disclaimer,
        notes: dto.notes?.trim() ?? null,
      },
    });

    return mapRecoveryRow(saved);
  }

  async deleteRecoveryLog(userId: string, logId: string) {
    const existing = await this.prisma.sleepRecoveryLog.findUnique({
      where: { id: logId },
      select: { id: true, userId: true },
    });
    if (!existing || existing.userId !== userId) {
      throw new NotFoundException('Recovery log not found');
    }

    await this.prisma.sleepRecoveryLog.delete({ where: { id: logId } });
    return { deleted: true, id: logId };
  }
}
