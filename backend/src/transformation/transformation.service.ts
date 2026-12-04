import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TransformationGoalType, TransformationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import {
  GOAL_RATE_BOUNDS,
  MetabolicCalculator,
} from '../users/domain/metabolic-calculator';
import { formatUtcYyyyMmDd, parseStrictUtcCalendarDate } from '../common/utils/date.util';
import { evaluateTransformation } from './domain/transformation-evaluator';
import { EvaluateTransformationDto } from './dto/transformation.dto';

@Injectable()
export class TransformationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
  ) {}

  private async gatherWindowInputs(userId: string, windowDays = 14) {
    const end = parseStrictUtcCalendarDate();
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - (windowDays - 1));

    const [
      profile,
      activeGoal,
      nutritionGoal,
      weightLogs,
      dailyNutrition,
      workouts,
      workoutPlan,
      activityLogs,
      recoveryLogs,
    ] = await Promise.all([
      this.prisma.userProfile.findUnique({ where: { userId } }),
      this.prisma.transformationGoal.findFirst({
        where: { userId, isActive: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.nutritionGoal.findUnique({ where: { userId } }),
      this.prisma.weightLog.findMany({
        where: { userId, date: { gte: start, lte: end } },
        orderBy: { date: 'asc' },
      }),
      this.prisma.dailyNutrition.findMany({
        where: { userId, date: { gte: start, lte: end } },
      }),
      this.prisma.workoutSession.findMany({
        where: { userId, status: 'COMPLETED', date: { gte: start, lte: end } },
        select: { id: true },
      }),
      this.prisma.workoutPlan.findFirst({
        where: { userId, isActive: true },
        orderBy: { createdAt: 'desc' },
        select: { daysPerWeek: true },
      }),
      this.prisma.dailyActivityLog.findMany({
        where: { userId, date: { gte: start, lte: end } },
      }),
      this.prisma.sleepRecoveryLog.findMany({
        where: { userId, date: { gte: start, lte: end } },
        orderBy: { date: 'desc' },
      }),
    ]);

    const loggedNutritionDays = dailyNutrition.filter((d) => d.calories > 0);
    const avgCaloriesLogged =
      loggedNutritionDays.length > 0
        ? loggedNutritionDays.reduce((s, d) => s + d.calories, 0) /
          loggedNutritionDays.length
        : null;
    const avgProteinLogged =
      loggedNutritionDays.length > 0
        ? loggedNutritionDays.reduce((s, d) => s + d.protein, 0) /
          loggedNutritionDays.length
        : null;

    const avgSteps =
      activityLogs.length > 0
        ? Math.round(
            activityLogs.reduce((s, a) => s + a.steps, 0) / activityLogs.length,
          )
        : null;

    const avgReadinessScore =
      recoveryLogs.length > 0
        ? recoveryLogs.reduce((s, r) => s + r.readinessScore, 0) / recoveryLogs.length
        : null;

    const requiresMedicalAttention =
      recoveryLogs.length > 0 && Boolean(recoveryLogs[0].requiresMedicalAttention);

    const goalType =
      activeGoal?.goalType ?? TransformationGoalType.GENERAL_FITNESS;
    const currentTargetCalories =
      activeGoal?.targetCalories ?? nutritionGoal?.calories ?? 2000;
    const currentProteinG =
      activeGoal?.targetProteinG ?? nutritionGoal?.protein ?? 140;
    const currentCarbsG =
      activeGoal?.targetCarbsG ?? nutritionGoal?.carbohydrates ?? 220;
    const currentFatG = activeGoal?.targetFatG ?? nutritionGoal?.fat ?? 60;
    const targetRateKgPerWeek =
      activeGoal?.targetRateKgPerWeek ??
      GOAL_RATE_BOUNDS[goalType]?.defaultRate ??
      0;

    return {
      profile,
      activeGoal,
      nutritionGoal,
      evalInput: {
        sex: profile?.sex ?? null,
        age: profile?.age ?? 25,
        heightCm: profile?.heightCm ?? 170,
        currentWeightKg: profile?.currentWeightKg ?? null,
        goalType,
        targetRateKgPerWeek,
        currentTargetCalories,
        currentProteinG,
        currentCarbsG,
        currentFatG,
        windowDays,
        weightLogs: weightLogs.map((w) => ({
          date: formatUtcYyyyMmDd(w.date),
          weightKg: w.weightKg,
        })),
        nutritionDaysLogged: loggedNutritionDays.length,
        avgCaloriesLogged,
        avgProteinLogged,
        workoutsCompleted: workouts.length,
        plannedWorkoutsPerWindow: Math.round(
          ((workoutPlan?.daysPerWeek ?? 3) / 7) * windowDays,
        ),
        avgSteps,
        avgReadinessScore,
        requiresMedicalAttention,
      },
    };
  }

  async getSummary(userId: string) {
    const [{ profile, activeGoal, nutritionGoal, evalInput }, latestAssessment] =
      await Promise.all([
        this.gatherWindowInputs(userId, 14),
        this.prisma.transformationAssessment.findFirst({
          where: { userId },
          orderBy: { evaluatedAt: 'desc' },
        }),
      ]);

    const liveEvaluation = evaluateTransformation(evalInput);

    return {
      hasActiveGoal: Boolean(activeGoal),
      onboardingCompleted: Boolean(profile?.onboardingCompletedAt),
      activeGoal,
      nutritionGoal,
      liveStatus: liveEvaluation.status,
      hasSufficientData: liveEvaluation.hasSufficientData,
      weighInCount14d: liveEvaluation.weighInCount,
      observedRateKgPerWeek: liveEvaluation.observedRateKgPerWeek,
      targetRateKgPerWeek: liveEvaluation.targetRateKgPerWeek,
      recommendedCalorieDelta: liveEvaluation.recommendedCalorieDelta,
      safetyFloorKcal: liveEvaluation.safetyFloorKcal,
      factsUsed: liveEvaluation.factsUsed,
      estimates: liveEvaluation.estimates,
      rationale: liveEvaluation.rationale,
      latestAssessment: latestAssessment
        ? {
            ...latestAssessment,
            evaluatedAt: latestAssessment.evaluatedAt.toISOString(),
            appliedAt: latestAssessment.appliedAt?.toISOString() ?? null,
            dismissedAt: latestAssessment.dismissedAt?.toISOString() ?? null,
          }
        : null,
      hasPendingAdjustment: Boolean(
        latestAssessment &&
          latestAssessment.appliedAt === null &&
          latestAssessment.dismissedAt === null &&
          latestAssessment.recommendedCalorieDelta !== 0,
      ),
    };
  }

  async evaluate(userId: string, dto: EvaluateTransformationDto) {
    const windowDays = dto.windowDays ?? 14;
    const { evalInput } = await this.gatherWindowInputs(userId, windowDays);
    const result = evaluateTransformation(evalInput);

    let aiSummary: string | null = null;
    if (result.hasSufficientData && dto.includeAiRationale !== false) {
      try {
        const prompt = this.aiService.buildUntrustedPrompt(
          'Summarize this transformation assessment in 2 clear, supportive, non-clinical sentences. Return JSON {"summary": "..."}.',
          {
            status: result.status,
            observedRateKgPerWeek: result.observedRateKgPerWeek,
            targetRateKgPerWeek: result.targetRateKgPerWeek,
            recommendedCalorieDelta: result.recommendedCalorieDelta,
            baselineRationale: result.rationale,
          },
        );
        const aiRes = await this.aiService.generateStructuredText<{
          summary?: string;
        }>(userId, 'TRANSFORMATION_RATIONALE', {
          prompt,
          taskType: 'TRANSFORMATION_RATIONALE',
          systemInstruction:
            'Summarize deterministically computed metrics without changing any numbers or making medical claims.',
        });
        if (typeof aiRes.data?.summary === 'string' && aiRes.data.summary.trim()) {
          aiSummary = aiRes.data.summary.trim().slice(0, 600);
        }
      } catch {
        // Non-blocking: deterministic rationale stays intact even if quota hit
        aiSummary = null;
      }
    }

    const saved = await this.prisma.transformationAssessment.create({
      data: {
        userId,
        windowDays,
        status: result.status,
        weighInCount: result.weighInCount,
        observedRateKgPerWeek: result.observedRateKgPerWeek,
        targetRateKgPerWeek: result.targetRateKgPerWeek,
        calorieAdherencePct: result.calorieAdherencePct,
        workoutCompletionPct: result.workoutCompletionPct,
        avgReadinessScore: result.avgReadinessScore,
        currentTargetCalories: result.currentTargetCalories,
        recommendedCalorieDelta: result.recommendedCalorieDelta,
        proposedTargetCalories: result.proposedTargetCalories,
        proposedProteinG: result.proposedProteinG,
        proposedCarbsG: result.proposedCarbsG,
        proposedFatG: result.proposedFatG,
        safetyFloorApplied: result.safetyFloorApplied,
        safetyFloorKcal: result.safetyFloorKcal,
        rationale: result.rationale,
        aiSummary,
        factsUsed: result.factsUsed as any,
        estimates: result.estimates as any,
      },
    });

    return {
      assessment: {
        ...saved,
        evaluatedAt: saved.evaluatedAt.toISOString(),
        appliedAt: null,
        dismissedAt: null,
      },
    };
  }

  async applyAdjustment(userId: string, assessmentId: string) {
    return this.prisma.$transaction(async (tx) => {
      const assessment = await tx.transformationAssessment.findFirst({
        where: { id: assessmentId, userId },
      });
      if (!assessment) {
        throw new NotFoundException('Transformation assessment not found');
      }
      if (assessment.appliedAt !== null) {
        throw new ConflictException('Adjustment has already been applied');
      }
      if (assessment.dismissedAt !== null) {
        throw new ConflictException('Dismissed assessment cannot be applied');
      }
      if (assessment.status === TransformationStatus.INSUFFICIENT_DATA) {
        throw new BadRequestException(
          'Cannot apply calorie adjustment from an INSUFFICIENT_DATA assessment',
        );
      }

      const [profile, activeGoal] = await Promise.all([
        tx.userProfile.findUnique({ where: { userId } }),
        tx.transformationGoal.findFirst({
          where: { userId, isActive: true },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      const floor = MetabolicCalculator.getSafetyFloorKcal(
        profile?.sex ?? null,
        profile?.age ?? 25,
      );
      if (assessment.proposedTargetCalories < floor) {
        throw new BadRequestException(
          `Proposed target (${assessment.proposedTargetCalories} kcal) violates safety floor (${floor} kcal)`,
        );
      }

      const currentGoalType =
        activeGoal?.goalType ?? TransformationGoalType.GENERAL_FITNESS;

      await tx.transformationGoal.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false },
      });

      const createdGoal = await tx.transformationGoal.create({
        data: {
          userId,
          goalType: currentGoalType,
          targetRateKgPerWeek: assessment.targetRateKgPerWeek,
          targetCalories: assessment.proposedTargetCalories,
          targetProteinG: assessment.proposedProteinG,
          targetCarbsG: assessment.proposedCarbsG,
          targetFatG: assessment.proposedFatG,
          targetFiberG:
            activeGoal?.targetFiberG ??
            Math.max(20, Math.round((assessment.proposedTargetCalories / 1000) * 14)),
          targetWaterMl: activeGoal?.targetWaterMl ?? 2500,
          bmrKcal: activeGoal?.bmrKcal ?? 1600,
          tdeeKcal: activeGoal?.tdeeKcal ?? 2200,
          calculationMethod: activeGoal?.calculationMethod ?? 'MIFFLIN_ST_JEOR',
          uncertaintyPct: activeGoal?.uncertaintyPct ?? 12,
          projectedMilestones: (activeGoal?.projectedMilestones as any) ?? [],
          safetyFloorApplied: assessment.safetyFloorApplied,
          isActive: true,
        },
      });

      const syncedNutritionGoal = await tx.nutritionGoal.upsert({
        where: { userId },
        update: {
          calories: assessment.proposedTargetCalories,
          protein: assessment.proposedProteinG,
          carbohydrates: assessment.proposedCarbsG,
          fat: assessment.proposedFatG,
        },
        create: {
          userId,
          calories: assessment.proposedTargetCalories,
          protein: assessment.proposedProteinG,
          carbohydrates: assessment.proposedCarbsG,
          fat: assessment.proposedFatG,
          fiber: Math.max(20, Math.round((assessment.proposedTargetCalories / 1000) * 14)),
          sugar: Math.round((assessment.proposedTargetCalories * 0.1) / 4),
          sodium: 2300,
          water: 2500,
        },
      });

      const updatedAssessment = await tx.transformationAssessment.update({
        where: { id: assessment.id },
        data: {
          appliedAt: new Date(),
          appliedGoalId: createdGoal.id,
        },
      });

      return {
        applied: true,
        assessment: {
          ...updatedAssessment,
          evaluatedAt: updatedAssessment.evaluatedAt.toISOString(),
          appliedAt: updatedAssessment.appliedAt?.toISOString() ?? null,
        },
        activeGoal: createdGoal,
        nutritionGoal: syncedNutritionGoal,
      };
    });
  }

  async dismissAssessment(userId: string, assessmentId: string) {
    const existing = await this.prisma.transformationAssessment.findFirst({
      where: { id: assessmentId, userId },
    });
    if (!existing) {
      throw new NotFoundException('Transformation assessment not found');
    }
    if (existing.appliedAt !== null) {
      throw new ConflictException('Applied assessment cannot be dismissed');
    }

    const updated = await this.prisma.transformationAssessment.update({
      where: { id: existing.id },
      data: { dismissedAt: existing.dismissedAt ?? new Date() },
    });

    return {
      dismissed: true,
      id: updated.id,
      dismissedAt: updated.dismissedAt?.toISOString() ?? null,
    };
  }

  async getTimeline(userId: string, limit = 20) {
    const items = await this.prisma.transformationAssessment.findMany({
      where: { userId },
      orderBy: { evaluatedAt: 'desc' },
      take: limit,
    });

    return {
      items: items.map((item) => ({
        ...item,
        evaluatedAt: item.evaluatedAt.toISOString(),
        appliedAt: item.appliedAt?.toISOString() ?? null,
        dismissedAt: item.dismissedAt?.toISOString() ?? null,
      })),
    };
  }
}
