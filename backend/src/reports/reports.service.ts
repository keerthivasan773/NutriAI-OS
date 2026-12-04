import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { formatUtcYyyyMmDd, parseStrictUtcCalendarDate } from '../common/utils/date.util';
import { PdfRendererService } from './pdf-renderer.service';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    private readonly pdfRenderer: PdfRendererService,
  ) {}

  async listWeeklyReports(userId: string, limit = 10) {
    const items = await this.prisma.weeklyReport.findMany({
      where: { userId },
      orderBy: { weekStartDate: 'desc' },
      take: limit,
    });

    return {
      items: items.map((r) => this.serializeReportSummary(r)),
    };
  }

  private normalizeRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  }

  private serializeReportSummary(r: any) {
    const factsRaw = this.normalizeRecord(r.factsUsed);
    const estRaw = this.normalizeRecord(r.estimates);
    const weekStartDate = formatUtcYyyyMmDd(r.weekStartDate);
    const weekEndDate = formatUtcYyyyMmDd(r.weekEndDate);

    return {
      ...r,
      weekStartDate,
      weekEndDate,
      factsUsed: {
        weekStartDate,
        weekEndDate,
        weighInCount:
          typeof factsRaw.weighInCount === 'number' ? factsRaw.weighInCount : 0,
        weightStartKg: r.weightStartKg,
        weightEndKg: r.weightEndKg,
        weightDeltaKg: r.weightDeltaKg,
        nutritionDaysLogged:
          typeof factsRaw.nutritionDaysLogged === 'number'
            ? factsRaw.nutritionDaysLogged
            : 0,
        avgCalories: r.avgCalories,
        avgProteinG: r.avgProteinG,
        workoutsCompleted: r.workoutsCompleted,
        totalVolumeKg:
          typeof factsRaw.totalVolumeKg === 'number' ? factsRaw.totalVolumeKg : 0,
        prsAchieved: Array.isArray(factsRaw.prsAchieved)
          ? factsRaw.prsAchieved.filter((x): x is string => typeof x === 'string')
          : [],
        cardioMinutes: r.cardioMinutes,
        activityDaysLogged:
          typeof factsRaw.activityDaysLogged === 'number'
            ? factsRaw.activityDaysLogged
            : 0,
        avgSteps: r.avgSteps,
        habitCompletionPct: r.habitCompletionPct,
        avgReadinessScore: r.avgReadinessScore,
      },
      estimates: {
        calorieAdherencePct: r.calorieAdherencePct,
        estimatedWorkoutBurnKcal:
          typeof estRaw.estimatedWorkoutBurnKcal === 'number'
            ? estRaw.estimatedWorkoutBurnKcal
            : 0,
        estimatedCardioBurnKcal:
          typeof estRaw.estimatedCardioBurnKcal === 'number'
            ? estRaw.estimatedCardioBurnKcal
            : 0,
        isClinicalDiagnostic: false as const,
      },
      createdAt: r.createdAt.toISOString(),
    };
  }

  async getWeeklyReportDetail(userId: string, reportId: string) {
    const reportRow = await this.prisma.weeklyReport.findFirst({
      where: { id: reportId, userId },
    });

    if (!reportRow) {
      throw new NotFoundException('Weekly report not found');
    }

    const [profile, nutritionGoal, weightLogs, activityLogs, dailyNutrition, recoveryLogs] =
      await Promise.all([
        this.prisma.userProfile.findUnique({
          where: { userId },
          select: { weightUnit: true, lengthUnit: true },
        }),
        this.prisma.nutritionGoal.findUnique({
          where: { userId },
          select: { calories: true, protein: true, carbohydrates: true, fat: true, water: true },
        }),
        this.prisma.weightLog.findMany({
          where: {
            userId,
            date: { gte: reportRow.weekStartDate, lte: reportRow.weekEndDate },
          },
          orderBy: { date: 'asc' },
          select: { date: true, weightKg: true },
        }),
        this.prisma.dailyActivityLog.findMany({
          where: {
            userId,
            date: { gte: reportRow.weekStartDate, lte: reportRow.weekEndDate },
          },
          orderBy: { date: 'asc' },
          select: { date: true, steps: true, activeMinutes: true },
        }),
        this.prisma.dailyNutrition.findMany({
          where: {
            userId,
            date: { gte: reportRow.weekStartDate, lte: reportRow.weekEndDate },
          },
          orderBy: { date: 'asc' },
          select: { date: true, calories: true, protein: true },
        }),
        this.prisma.sleepRecoveryLog.findMany({
          where: {
            userId,
            date: { gte: reportRow.weekStartDate, lte: reportRow.weekEndDate },
          },
          orderBy: { date: 'asc' },
          select: { date: true, readinessScore: true, sleepHours: true },
        }),
      ]);

    const serialized = this.serializeReportSummary(reportRow);
    const weightUnit = profile?.weightUnit === 'LB' ? 'LB' : 'KG';
    const displayWeightLabel = weightUnit === 'LB' ? 'lb' : 'kg';
    const kgToDisplayFactor = weightUnit === 'LB' ? 2.2046226218 : 1;

    return {
      report: serialized,
      units: {
        weightUnit,
        displayWeightLabel,
        kgToDisplayFactor,
      },
      factsUsed: serialized.factsUsed,
      estimates: serialized.estimates,
      sections: {
        nutrition: {
          avgCalories: serialized.avgCalories,
          targetCalories: nutritionGoal?.calories ?? null,
          avgProteinG: serialized.avgProteinG,
          targetProteinG: nutritionGoal?.protein ?? null,
          daysLogged: serialized.factsUsed.nutritionDaysLogged,
          calorieAdherencePct: serialized.calorieAdherencePct,
        },
        training: {
          workoutsCompleted: serialized.workoutsCompleted,
          totalVolumeKg: serialized.factsUsed.totalVolumeKg,
          cardioMinutes: serialized.cardioMinutes,
          prsAchieved: serialized.factsUsed.prsAchieved,
        },
        recovery: {
          avgSteps: serialized.avgSteps,
          activityDaysLogged: serialized.factsUsed.activityDaysLogged,
          habitCompletionPct: serialized.habitCompletionPct,
          avgReadinessScore: serialized.avgReadinessScore,
        },
      },
      series: {
        weights: weightLogs.map((w) => ({
          date: formatUtcYyyyMmDd(w.date),
          weightKg: w.weightKg,
        })),
        steps: activityLogs.map((a) => ({
          date: formatUtcYyyyMmDd(a.date),
          steps: a.steps,
          activeMinutes: a.activeMinutes,
        })),
        calories: dailyNutrition.map((n) => ({
          date: formatUtcYyyyMmDd(n.date),
          calories: n.calories,
          protein: n.protein,
        })),
        readiness: recoveryLogs.map((r) => ({
          date: formatUtcYyyyMmDd(r.date),
          readinessScore: r.readinessScore,
          sleepHours: r.sleepHours,
        })),
      },
      epistemicLabels: {
        measuredLogsLabel: 'Measured User Logs',
        algorithmicEstimatesLabel: 'Algorithmic Estimates',
        clinicalDisclaimer:
          'Non-clinical coaching summary separating logged measurements from algorithmic estimates.',
      },
      disclaimer:
        'Non-clinical coaching summary separating logged measurements from algorithmic estimates.',
    };
  }

  async generateWeeklyReport(userId: string, rawStartDate?: string) {
    let weekStartDate: Date;
    if (rawStartDate) {
      weekStartDate = parseStrictUtcCalendarDate(rawStartDate);
    } else {
      const today = parseStrictUtcCalendarDate();
      weekStartDate = new Date(today);
      weekStartDate.setUTCDate(weekStartDate.getUTCDate() - 6);
    }
    const weekEndDate = new Date(weekStartDate);
    weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 6);

    const endExclusive = new Date(weekEndDate);
    endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

    const [
      nutritionGoal,
      dailyNutrition,
      weightLogs,
      workouts,
      prs,
      cardioSessions,
      activityLogs,
      habitLogs,
      recoveryLogs,
      latestAssessment,
    ] = await Promise.all([
      this.prisma.nutritionGoal.findUnique({ where: { userId } }),
      this.prisma.dailyNutrition.findMany({
        where: { userId, date: { gte: weekStartDate, lte: weekEndDate } },
      }),
      this.prisma.weightLog.findMany({
        where: { userId, date: { gte: weekStartDate, lte: weekEndDate } },
        orderBy: { date: 'asc' },
      }),
      this.prisma.workoutSession.findMany({
        where: {
          userId,
          status: 'COMPLETED',
          date: { gte: weekStartDate, lte: weekEndDate },
        },
        include: { exercises: { include: { sets: true } } },
      }),
      this.prisma.personalRecord.findMany({
        where: {
          userId,
          achievedDate: { gte: weekStartDate, lt: endExclusive },
        },
        take: 15,
      }),
      this.prisma.cardioSession.findMany({
        where: { userId, date: { gte: weekStartDate, lte: weekEndDate } },
      }),
      this.prisma.dailyActivityLog.findMany({
        where: { userId, date: { gte: weekStartDate, lte: weekEndDate } },
      }),
      this.prisma.habitLog.findMany({
        where: { userId, date: { gte: weekStartDate, lte: weekEndDate } },
      }),
      this.prisma.sleepRecoveryLog.findMany({
        where: { userId, date: { gte: weekStartDate, lte: weekEndDate } },
      }),
      this.prisma.transformationAssessment.findFirst({
        where: { userId },
        orderBy: { evaluatedAt: 'desc' },
      }),
    ]);

    const loggedNutrition = dailyNutrition.filter((d) => d.calories > 0);
    const avgCalories =
      loggedNutrition.length > 0
        ? Math.round(
            loggedNutrition.reduce((s, d) => s + d.calories, 0) /
              loggedNutrition.length,
          )
        : null;
    const avgProteinG =
      loggedNutrition.length > 0
        ? Math.round(
            (loggedNutrition.reduce((s, d) => s + d.protein, 0) /
              loggedNutrition.length) *
              10,
          ) / 10
        : null;

    const calorieAdherencePct =
      avgCalories !== null && nutritionGoal && nutritionGoal.calories > 0
        ? Math.round(
            Math.max(
              0,
              100 -
                (Math.abs(avgCalories - nutritionGoal.calories) /
                  nutritionGoal.calories) *
                  100,
            ) * 10,
          ) / 10
        : null;

    const weightStartKg = weightLogs.length >= 2 ? weightLogs[0].weightKg : null;
    const weightEndKg =
      weightLogs.length >= 1 ? weightLogs[weightLogs.length - 1].weightKg : null;
    const weightDeltaKg =
      weightLogs.length >= 2 && weightStartKg !== null && weightEndKg !== null
        ? Math.round((weightEndKg - weightStartKg) * 100) / 100
        : null;

    const workoutsCompleted = workouts.length;
    const totalVolumeKg = Math.round(
      workouts.reduce(
        (sum, w) =>
          sum +
          w.exercises.reduce(
            (es, ex) =>
              es +
              ex.sets
                .filter((st) => st.isCompleted)
                .reduce((ss, st) => ss + st.reps * st.weight, 0),
            0,
          ),
        0,
      ),
    );
    const cardioMinutes = cardioSessions.reduce(
      (sum, c) => sum + c.durationMinutes,
      0,
    );
    const avgSteps =
      activityLogs.length > 0
        ? Math.round(
            activityLogs.reduce((s, a) => s + a.steps, 0) / activityLogs.length,
          )
        : null;

    const habitCompletionPct =
      habitLogs.length > 0
        ? Math.round(
            (habitLogs.filter((h) => h.completed).length / habitLogs.length) *
              1000,
          ) / 10
        : null;

    const avgReadinessScore =
      recoveryLogs.length > 0
        ? Math.round(
            (recoveryLogs.reduce((s, r) => s + r.readinessScore, 0) /
              recoveryLogs.length) *
              10,
          ) / 10
        : null;

    const hasSufficientData =
      weightLogs.length >= 2 ||
      loggedNutrition.length >= 2 ||
      workoutsCompleted >= 1;

    const factsUsed = {
      weekStartDate: formatUtcYyyyMmDd(weekStartDate),
      weekEndDate: formatUtcYyyyMmDd(weekEndDate),
      weighInCount: weightLogs.length,
      weightStartKg,
      weightEndKg,
      weightDeltaKg,
      nutritionDaysLogged: loggedNutrition.length,
      avgCalories,
      avgProteinG,
      workoutsCompleted,
      totalVolumeKg,
      prsAchieved: prs.map((p) => `${p.exerciseName} (${p.recordType}: ${p.value} ${p.unit})`),
      cardioMinutes,
      activityDaysLogged: activityLogs.length,
      avgSteps,
      habitCompletionPct,
      avgReadinessScore,
    };

    const estimates = {
      calorieAdherencePct,
      estimatedWorkoutBurnKcal: Math.round(
        workouts.reduce((s, w) => s + (w.caloriesBurned ?? 0), 0),
      ),
      estimatedCardioBurnKcal: Math.round(
        cardioSessions.reduce((s, c) => s + c.caloriesBurned, 0),
      ),
      isClinicalDiagnostic: false,
    };

    let executiveSummary = hasSufficientData
      ? `Logged ${loggedNutrition.length} nutrition days (${avgCalories ?? '--'} avg kcal) and ${workoutsCompleted} completed workout sessions during ${formatUtcYyyyMmDd(weekStartDate)}..${formatUtcYyyyMmDd(weekEndDate)}.`
      : 'Insufficient weekly data logged yet. Track at least 2 weigh-ins, 2 nutrition days, or 1 workout to populate trend analytics.';
    let highlights: string[] = hasSufficientData
      ? [
          `${workoutsCompleted} training sessions (${totalVolumeKg} kg tonnage)`,
          weightDeltaKg !== null
            ? `Weekly weight change: ${weightDeltaKg >= 0 ? '+' : ''}${weightDeltaKg} kg`
            : 'Fewer than 2 weigh-ins this week (weight velocity withheld honestly)',
        ]
      : ['Started building weekly baseline telemetry.'];
    let focusNextWeek: string[] = [
      'Log morning weight consistently 3+ times under similar conditions.',
      'Aim for >= 80% protein and daily step consistency.',
    ];
    let generatedByAi = false;

    try {
      const prompt = this.aiService.buildUntrustedPrompt(
        'Generate a concise weekly coaching summary JSON {executiveSummary, highlights, focusNextWeek} using only real numbers in context.',
        { hasSufficientData, factsUsed, estimates },
      );
      const aiRes = await this.aiService.generateStructuredText<{
        executiveSummary?: string;
        highlights?: string[];
        focusNextWeek?: string[];
      }>(userId, 'WEEKLY_SUMMARY', {
        prompt,
        taskType: 'WEEKLY_SUMMARY',
        systemInstruction:
          'Summarize strictly from logged factsUsed without medical diagnosis or fabricated metrics.',
      });
      if (typeof aiRes.data?.executiveSummary === 'string' && aiRes.data.executiveSummary.trim()) {
        executiveSummary = aiRes.data.executiveSummary.trim().slice(0, 1000);
        if (Array.isArray(aiRes.data.highlights)) {
          const cleanHighlights = aiRes.data.highlights
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 240))
            .slice(0, 5);
          if (cleanHighlights.length > 0) highlights = cleanHighlights;
        }
        if (Array.isArray(aiRes.data.focusNextWeek)) {
          const cleanFocus = aiRes.data.focusNextWeek
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 240))
            .slice(0, 4);
          if (cleanFocus.length > 0) focusNextWeek = cleanFocus;
        }
        generatedByAi = true;
      }
    } catch {
      generatedByAi = false;
    }

    const saved = await this.prisma.weeklyReport.upsert({
      where: { userId_weekStartDate: { userId, weekStartDate } },
      update: {
        weekEndDate,
        weightStartKg,
        weightEndKg,
        weightDeltaKg,
        avgCalories,
        avgProteinG,
        calorieAdherencePct,
        workoutsCompleted,
        cardioMinutes,
        avgSteps,
        habitCompletionPct,
        avgReadinessScore,
        transformationStatus: latestAssessment?.status ?? null,
        hasSufficientData,
        executiveSummary,
        highlights,
        focusNextWeek,
        factsUsed: factsUsed as any,
        estimates: estimates as any,
        metricsSnapshot: { factsUsed, estimates } as any,
        generatedByAi,
      },
      create: {
        userId,
        weekStartDate,
        weekEndDate,
        weightStartKg,
        weightEndKg,
        weightDeltaKg,
        avgCalories,
        avgProteinG,
        calorieAdherencePct,
        workoutsCompleted,
        cardioMinutes,
        avgSteps,
        habitCompletionPct,
        avgReadinessScore,
        transformationStatus: latestAssessment?.status ?? null,
        hasSufficientData,
        executiveSummary,
        highlights,
        focusNextWeek,
        factsUsed: factsUsed as any,
        estimates: estimates as any,
        metricsSnapshot: { factsUsed, estimates } as any,
        generatedByAi,
      },
    });

    return {
      report: {
        ...saved,
        weekStartDate: formatUtcYyyyMmDd(saved.weekStartDate),
        weekEndDate: formatUtcYyyyMmDd(saved.weekEndDate),
        createdAt: saved.createdAt.toISOString(),
      },
    };
  }

  async renderReportPdfBuffer(userId: string, reportId: string) {
    const [report, user, profile] = await Promise.all([
      this.prisma.weeklyReport.findFirst({ where: { id: reportId, userId } }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
      this.prisma.userProfile.findUnique({
        where: { userId },
        select: { weightUnit: true },
      }),
    ]);

    if (!report) {
      throw new NotFoundException('Weekly report not found');
    }

    const startStr = formatUtcYyyyMmDd(report.weekStartDate);
    const endStr = formatUtcYyyyMmDd(report.weekEndDate);
    const weightUnit = profile?.weightUnit === 'LB' ? 'lb' : 'kg';
    const formatW = (kg: number | null) =>
      kg === null
        ? '--'
        : weightUnit === 'lb'
          ? `${(kg * 2.20462).toFixed(1)} lb`
          : `${kg.toFixed(1)} kg`;

    const buffer = this.pdfRenderer.renderWeeklyReportPdf({
      title: 'NutriAI OS — Weekly Coaching Report',
      subtitle: `Period: ${startStr} to ${endStr}`,
      athleteName: user?.name || 'NutriAI Athlete',
      disclaimer:
        'Non-clinical coaching summary separated by measured logs vs algorithmic estimates. Consult a healthcare professional for medical advice.',
      sections: [
        {
          heading: '1. Executive Summary',
          lines: [report.executiveSummary],
        },
        {
          heading: '2. Nutrition & Body Weight (Measured Logs)',
          lines: [
            `Average Calories: ${report.avgCalories ?? '--'} kcal | Avg Protein: ${report.avgProteinG ?? '--'} g | Adherence: ${report.calorieAdherencePct ?? '--'}%`,
            `Start Weight: ${formatW(report.weightStartKg)} | End Weight: ${formatW(report.weightEndKg)} | Delta: ${
              report.weightDeltaKg !== null ? `${report.weightDeltaKg} kg` : 'Insufficient (< 2 weigh-ins)'
            }`,
          ],
        },
        {
          heading: '3. Training, Activity & Recovery',
          lines: [
            `Completed Workouts: ${report.workoutsCompleted} | Cardio: ${report.cardioMinutes} min | Avg Steps: ${report.avgSteps ?? '--'}`,
            `Habit Completion: ${report.habitCompletionPct ?? '--'}% | Avg Readiness: ${report.avgReadinessScore ?? '--'}/100`,
          ],
        },
        {
          heading: '4. Highlights & Focus Next Week',
          lines: [
            ...report.highlights.map((h) => `Highlight: ${h}`),
            ...report.focusNextWeek.map((f) => `Next Week: ${f}`),
          ],
        },
      ],
    });

    return {
      buffer,
      filename: `nutriai-weekly-report-${startStr}.pdf`,
    };
  }
}
