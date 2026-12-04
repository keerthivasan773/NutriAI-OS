import {
  BiologicalSex,
  TransformationGoalType,
  TransformationStatus,
} from '@prisma/client';
import {
  GOAL_RATE_BOUNDS,
  MetabolicCalculator,
} from '../../users/domain/metabolic-calculator';

export interface TransformationEvalInput {
  sex?: BiologicalSex | null;
  age?: number | null;
  heightCm?: number | null;
  currentWeightKg?: number | null;
  goalType: TransformationGoalType;
  targetRateKgPerWeek: number;
  currentTargetCalories: number;
  currentProteinG: number;
  currentCarbsG: number;
  currentFatG: number;
  windowDays: number;
  weightLogs: Array<{ date: string; weightKg: number }>;
  nutritionDaysLogged: number;
  avgCaloriesLogged: number | null;
  avgProteinLogged: number | null;
  workoutsCompleted: number;
  plannedWorkoutsPerWindow: number;
  avgSteps: number | null;
  avgReadinessScore: number | null;
  requiresMedicalAttention: boolean;
}

export interface TransformationEvalOutput {
  status: TransformationStatus;
  weighInCount: number;
  hasSufficientData: boolean;
  observedRateKgPerWeek: number | null;
  targetRateKgPerWeek: number;
  calorieAdherencePct: number | null;
  workoutCompletionPct: number | null;
  avgReadinessScore: number | null;
  currentTargetCalories: number;
  recommendedCalorieDelta: number;
  proposedTargetCalories: number;
  proposedProteinG: number;
  proposedCarbsG: number;
  proposedFatG: number;
  safetyFloorApplied: boolean;
  safetyFloorKcal: number;
  rationale: string;
  factsUsed: Record<string, unknown>;
  estimates: Record<string, unknown>;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function evaluateTransformation(
  input: TransformationEvalInput,
): TransformationEvalOutput {
  const safetyFloorKcal = MetabolicCalculator.getSafetyFloorKcal(
    input.sex,
    input.age ?? 25,
  );
  const currentCalories = Math.max(
    safetyFloorKcal,
    Math.round(input.currentTargetCalories),
  );

  const sortedWeights = [...input.weightLogs].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const weighInCount = sortedWeights.length;

  let observedRateKgPerWeek: number | null = null;
  let weightSpanDays = 0;

  if (weighInCount >= 2) {
    const first = sortedWeights[0];
    const last = sortedWeights[weighInCount - 1];
    weightSpanDays = Math.round(
      (Date.parse(`${last.date}T00:00:00.000Z`) -
        Date.parse(`${first.date}T00:00:00.000Z`)) /
        86_400_000,
    );
    if (weightSpanDays >= 1) {
      const weeks = Math.max(1, weightSpanDays / 7);
      // Use midpoint split average when >= 4 weigh-ins to reduce water noise
      if (weighInCount >= 4) {
        const half = Math.floor(weighInCount / 2);
        const firstAvg =
          sortedWeights.slice(0, half).reduce((s, w) => s + w.weightKg, 0) / half;
        const secondSlice = sortedWeights.slice(half);
        const secondAvg =
          secondSlice.reduce((s, w) => s + w.weightKg, 0) / secondSlice.length;
        const midWeeks = Math.max(0.5, weeks / 2);
        observedRateKgPerWeek = round2((secondAvg - firstAvg) / midWeeks);
      } else {
        observedRateKgPerWeek = round2((last.weightKg - first.weightKg) / weeks);
      }
    }
  }

  const calorieAdherencePct =
    input.nutritionDaysLogged > 0 &&
    input.avgCaloriesLogged !== null &&
    currentCalories > 0
      ? round1(
          Math.max(
            0,
            100 -
              (Math.abs(input.avgCaloriesLogged - currentCalories) /
                currentCalories) *
                100,
          ),
        )
      : null;

  const workoutCompletionPct =
    input.plannedWorkoutsPerWindow > 0
      ? round1(
          Math.min(
            100,
            (input.workoutsCompleted / input.plannedWorkoutsPerWindow) * 100,
          ),
        )
      : null;

  const hasSufficientData = weighInCount >= 2 && weightSpanDays >= 6;
  const recoveryConstrained =
    input.requiresMedicalAttention ||
    (input.avgReadinessScore !== null && input.avgReadinessScore < 45);

  let status: TransformationStatus = TransformationStatus.INSUFFICIENT_DATA;
  let rawDelta = 0;
  let rationale =
    'Log at least 2 weigh-ins spanning 7+ days to unlock trend velocity and adaptive calorie evaluation.';

  if (hasSufficientData && observedRateKgPerWeek !== null) {
    const targetRate = input.targetRateKgPerWeek;
    const adherenceHigh = calorieAdherencePct !== null && calorieAdherencePct >= 70;

    if (
      input.goalType === TransformationGoalType.FAT_LOSS ||
      targetRate < -0.1
    ) {
      if (
        observedRateKgPerWeek < -1.0 ||
        (targetRate < 0 && observedRateKgPerWeek < targetRate - 0.35)
      ) {
        status = TransformationStatus.TOO_FAST_LOSS;
        rawDelta = 150;
        rationale = `Weight is dropping faster than targeted (${observedRateKgPerWeek} kg/wk vs ${targetRate} kg/wk target). Increasing intake by +150 kcal protects lean tissue and recovery.`;
      } else if (observedRateKgPerWeek > -0.1 && adherenceHigh) {
        status = TransformationStatus.PLATEAU;
        if (recoveryConstrained) {
          rawDelta = 0;
          rationale =
            'Weight velocity has flattened while adherence is high, but recovery or active pain caution is flagged. Holding calories steady to support recovery before lowering targets.';
        } else {
          rawDelta = -200;
          rationale = `Weight trend has stalled (${observedRateKgPerWeek} kg/wk) despite ${calorieAdherencePct}% calorie adherence. Proposing a conservative -200 kcal daily reduction.`;
        }
      } else {
        status = TransformationStatus.ON_TRACK;
        rawDelta = 0;
        rationale = `Progress aligns cleanly with your target pace (${observedRateKgPerWeek} kg/wk). Maintain current calorie and protein targets.`;
      }
    } else if (
      input.goalType === TransformationGoalType.MUSCLE_GAIN ||
      input.goalType === TransformationGoalType.LEAN_GAIN ||
      input.goalType === TransformationGoalType.STRENGTH ||
      targetRate > 0.1
    ) {
      if (observedRateKgPerWeek > 0.6 || observedRateKgPerWeek > targetRate + 0.3) {
        status = TransformationStatus.TOO_FAST_GAIN;
        rawDelta = -150;
        rationale = `Weight gain (${observedRateKgPerWeek} kg/wk) exceeds target lean pace (${targetRate} kg/wk). Tightening surplus by -150 kcal minimizes excess fat gain.`;
      } else if (observedRateKgPerWeek < 0.05 && adherenceHigh) {
        status = TransformationStatus.PLATEAU;
        rawDelta = 150;
        rationale = `Scale weight stalled (${observedRateKgPerWeek} kg/wk) alongside ${calorieAdherencePct}% calorie adherence. Adding +150 kcal/day supports hypertrophy progression.`;
      } else {
        status = TransformationStatus.ON_TRACK;
        rawDelta = 0;
        rationale = `Lean gain pace (${observedRateKgPerWeek} kg/wk) is on track. Keep training and hitting protein targets.`;
      }
    } else {
      // RECOMP / GENERAL_FITNESS
      if (observedRateKgPerWeek < -0.35) {
        status = TransformationStatus.TOO_FAST_LOSS;
        rawDelta = 150;
        rationale = `Weight dropped faster than recomp band (${observedRateKgPerWeek} kg/wk). Adding +150 kcal stabilizes lean mass.`;
      } else if (observedRateKgPerWeek > 0.35) {
        status = TransformationStatus.TOO_FAST_GAIN;
        rawDelta = -150;
        rationale = `Weight climbed above recomp band (${observedRateKgPerWeek} kg/wk). Trimming -150 kcal keeps body composition tight.`;
      } else {
        status = TransformationStatus.ON_TRACK;
        rawDelta = 0;
        rationale = `Body weight is holding steadily within your recomp band (${observedRateKgPerWeek} kg/wk).`;
      }
    }
  }

  // Clamp adjustment step to [-250, +250] and enforce safety floor
  const boundedDelta = Math.max(-250, Math.min(250, Math.round(rawDelta)));
  let proposedTargetCalories = Math.round(currentCalories + boundedDelta);
  let safetyFloorApplied = false;

  if (proposedTargetCalories < safetyFloorKcal) {
    proposedTargetCalories = safetyFloorKcal;
    safetyFloorApplied = true;
  }

  const effectiveDelta = proposedTargetCalories - currentCalories;

  // Derive safe macro split matching MetabolicCalculator bounds
  const latestWeightKg =
    weighInCount > 0
      ? sortedWeights[weighInCount - 1].weightKg
      : input.currentWeightKg ?? 70;
  const heightM = (input.heightCm ?? 170) / 100;
  const referenceWeightKg = Math.min(latestWeightKg, 28.75 * heightM * heightM);
  const goalProteinPerKg = GOAL_RATE_BOUNDS[input.goalType]?.proteinPerKg ?? 1.8;

  let proposedProteinG = Math.round(
    effectiveDelta === 0 && input.currentProteinG > 0
      ? input.currentProteinG
      : Math.max(referenceWeightKg * goalProteinPerKg, referenceWeightKg * 0.8),
  );
  let proposedFatG = Math.round(
    effectiveDelta === 0 && input.currentFatG > 0
      ? input.currentFatG
      : Math.max(referenceWeightKg * 0.6, (proposedTargetCalories * 0.25) / 9),
  );

  const minCarbsKcal = 50 * 4;
  if (proposedProteinG * 4 + proposedFatG * 9 > proposedTargetCalories - minCarbsKcal) {
    const minFatG = Math.round((proposedTargetCalories * 0.22) / 9);
    const maxFat = Math.floor((proposedTargetCalories - minCarbsKcal - proposedProteinG * 4) / 9);
    proposedFatG = Math.max(minFatG, Math.min(proposedFatG, maxFat));
    if (proposedProteinG * 4 + proposedFatG * 9 > proposedTargetCalories - minCarbsKcal) {
      proposedProteinG = Math.max(
        Math.round(referenceWeightKg * 0.8),
        Math.floor((proposedTargetCalories - minCarbsKcal - proposedFatG * 9) / 4),
      );
    }
  }

  const proposedCarbsG = Math.max(
    50,
    Math.round((proposedTargetCalories - proposedProteinG * 4 - proposedFatG * 9) / 4),
  );

  return {
    status,
    weighInCount,
    hasSufficientData,
    observedRateKgPerWeek: hasSufficientData ? observedRateKgPerWeek : null,
    targetRateKgPerWeek: input.targetRateKgPerWeek,
    calorieAdherencePct,
    workoutCompletionPct,
    avgReadinessScore:
      input.avgReadinessScore !== null ? round1(input.avgReadinessScore) : null,
    currentTargetCalories: currentCalories,
    recommendedCalorieDelta: hasSufficientData ? effectiveDelta : 0,
    proposedTargetCalories,
    proposedProteinG,
    proposedCarbsG,
    proposedFatG,
    safetyFloorApplied,
    safetyFloorKcal,
    rationale,
    factsUsed: {
      windowDays: input.windowDays,
      weighInCount,
      weightSpanDays,
      weightDates: sortedWeights.map((w) => w.date),
      nutritionDaysLogged: input.nutritionDaysLogged,
      avgCaloriesLogged:
        input.avgCaloriesLogged !== null ? Math.round(input.avgCaloriesLogged) : null,
      avgProteinLoggedG:
        input.avgProteinLogged !== null ? round1(input.avgProteinLogged) : null,
      workoutsCompleted: input.workoutsCompleted,
      avgSteps: input.avgSteps,
      avgReadinessScore: input.avgReadinessScore !== null ? round1(input.avgReadinessScore) : null,
      requiresMedicalAttention: input.requiresMedicalAttention,
    },
    estimates: {
      observedRateKgPerWeek: hasSufficientData ? observedRateKgPerWeek : null,
      recommendedCalorieDelta: hasSufficientData ? effectiveDelta : 0,
      safetyFloorKcal,
      safetyFloorApplied,
      isClinicalDiagnostic: false,
    },
  };
}
