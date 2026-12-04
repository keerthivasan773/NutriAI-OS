import type {
  ActivityLevel,
  BiologicalSex,
  BodyFatEstimationMethod,
  ProjectedMilestone,
  TransformationGoal,
  TransformationGoalType,
} from '@/lib/contracts/api';
import type { LengthUnit, WeightUnit } from '@/stores/app-store';

export const KG_TO_LB = 2.20462;
export const CM_PER_INCH = 2.54;

export function kgToLb(kg: number): number {
  return Number((kg * KG_TO_LB).toFixed(1));
}

export function lbToKg(lb: number): number {
  return Number((lb / KG_TO_LB).toFixed(2));
}

export function cmToIn(cm: number): number {
  return Number((cm / CM_PER_INCH).toFixed(1));
}

export function inToCm(inches: number): number {
  return Number((inches * CM_PER_INCH).toFixed(2));
}

export function convertWeightForDisplay(kg: number, unit: WeightUnit): number {
  return unit === 'lb' ? kgToLb(kg) : Number(kg.toFixed(1));
}

export function convertWeightToCanonicalKg(value: number, unit: WeightUnit): number {
  return unit === 'lb' ? lbToKg(value) : Number(value.toFixed(2));
}

export function convertLengthForDisplay(cm: number, unit: LengthUnit): number {
  return unit === 'in' ? cmToIn(cm) : Number(cm.toFixed(1));
}

export function convertLengthToCanonicalCm(value: number, unit: LengthUnit): number {
  return unit === 'in' ? inToCm(value) : Number(value.toFixed(2));
}

export function formatWeightValue(kg: number, unit: WeightUnit): string {
  const val = convertWeightForDisplay(kg, unit);
  return `${val.toFixed(1)} ${unit}`;
}

export function formatLengthValue(cm: number, unit: LengthUnit): string {
  const val = convertLengthForDisplay(cm, unit);
  return `${val.toFixed(1)} ${unit}`;
}

export function formatWeeklyRate(kgPerWeek: number, unit: WeightUnit): string {
  const converted = unit === 'lb' ? kgPerWeek * KG_TO_LB : kgPerWeek;
  const sign = converted > 0 ? '+' : '';
  return `${sign}${converted.toFixed(2)} ${unit}/wk`;
}

export function formatGoalTypeLabel(goalType: TransformationGoalType): string {
  const labels: Record<TransformationGoalType, string> = {
    FAT_LOSS: 'Fat Loss',
    MUSCLE_GAIN: 'Muscle Gain',
    LEAN_GAIN: 'Lean Gain',
    RECOMP: 'Body Recomposition',
    GENERAL_FITNESS: 'General Fitness',
    STRENGTH: 'Strength',
  };
  return labels[goalType];
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  SEDENTARY: 1.2,
  LIGHTLY_ACTIVE: 1.375,
  MODERATELY_ACTIVE: 1.55,
  VERY_ACTIVE: 1.725,
  EXTRA_ACTIVE: 1.9,
};

export const DEFAULT_BODY_FAT_UNCERTAINTY: Record<BodyFatEstimationMethod, number> = {
  NAVY_TAPE: 3.5,
  BIA: 4.0,
  CALIPER: 3.0,
  USER_ENTERED: 5.0,
};

export interface MetabolicPreviewInput {
  age: number;
  sex: BiologicalSex | null | undefined;
  heightCm: number;
  currentWeightKg: number;
  activityLevel: ActivityLevel;
  goalType: TransformationGoalType;
  targetRateKgPerWeek: number;
}

export interface MetabolicPreviewResult {
  bmrKcal: number;
  tdeeKcal: number;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  targetFiberG: number;
  targetWaterMl: number;
  uncertaintyPct: number;
  calculationMethod: 'MIFFLIN_ST_JEOR';
  bmrAssumption: 'MALE_OFFSET' | 'FEMALE_OFFSET' | 'NEUTRAL_MIDPOINT';
  safetyFloorKcal: number;
  safetyFloorApplied: boolean;
  minorAdvisory: boolean;
  projectedMilestones: ProjectedMilestone[];
}

export function getCaloricSafetyFloor(
  sex: BiologicalSex | null | undefined,
  age: number,
): number {
  const baseFloor = sex === 'MALE' ? 1500 : sex === 'FEMALE' ? 1200 : 1350;
  return age < 18 ? Math.max(baseFloor, 1350) : baseFloor;
}

export function calculateNavyBodyFatPct(input: {
  sex: BiologicalSex | null | undefined;
  heightCm: number;
  waistCm: number;
  neckCm: number;
  hipsCm?: number | null;
}): number | null {
  const { sex, heightCm, waistCm, neckCm, hipsCm } = input;
  if (heightCm <= 0 || waistCm <= 0 || neckCm <= 0) {
    return null;
  }

  let rawPct: number;
  if (sex === 'FEMALE') {
    if (!hipsCm || hipsCm <= 0) return null;
    const circumferenceDiff = waistCm + hipsCm - neckCm;
    if (circumferenceDiff <= 0) return null;
    rawPct =
      163.205 * Math.log10(circumferenceDiff) -
      97.684 * Math.log10(heightCm) -
      78.387;
  } else {
    const circumferenceDiff = waistCm - neckCm;
    if (circumferenceDiff <= 0) return null;
    rawPct =
      86.01 * Math.log10(circumferenceDiff) -
      70.041 * Math.log10(heightCm) +
      36.76;
  }

  if (!Number.isFinite(rawPct)) {
    return null;
  }

  return Number(Math.min(65, Math.max(3, rawPct)).toFixed(1));
}

export function calculateMetabolicPreview(
  input: MetabolicPreviewInput,
): MetabolicPreviewResult {
  const {
    age,
    sex,
    heightCm,
    currentWeightKg,
    activityLevel,
    goalType,
    targetRateKgPerWeek,
  } = input;

  let sexOffset = -78;
  let bmrAssumption: MetabolicPreviewResult['bmrAssumption'] = 'NEUTRAL_MIDPOINT';
  if (sex === 'MALE') {
    sexOffset = 5;
    bmrAssumption = 'MALE_OFFSET';
  } else if (sex === 'FEMALE') {
    sexOffset = -161;
    bmrAssumption = 'FEMALE_OFFSET';
  }

  const bmrKcal = Math.round(
    10 * currentWeightKg + 6.25 * heightCm - 5 * age + sexOffset,
  );
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel];
  const tdeeKcal = Math.round(bmrKcal * multiplier);
  const uncertaintyPct = bmrAssumption === 'NEUTRAL_MIDPOINT' ? 12 : 10;

  const dailyDelta = (targetRateKgPerWeek * 7700) / 7;
  const rawCalories = Math.round(tdeeKcal + dailyDelta);
  const minorAdvisory = age < 18;
  const safetyFloorKcal = getCaloricSafetyFloor(sex, age);
  const safetyFloorApplied = rawCalories < safetyFloorKcal;
  const targetCalories = Math.max(safetyFloorKcal, rawCalories);

  const heightM = heightCm / 100;
  const bmiReferenceMaxKg = 28.75 * heightM * heightM;
  const refWeightKg = Math.min(currentWeightKg, bmiReferenceMaxKg);

  const proteinFactor =
    goalType === 'FAT_LOSS' || goalType === 'RECOMP'
      ? 2.0
      : goalType === 'GENERAL_FITNESS'
        ? 1.6
        : 1.8;

  const targetProteinG = Math.round(refWeightKg * proteinFactor);
  let targetFatG = Math.max(
    Math.round(refWeightKg * 0.7),
    Math.round((targetCalories * 0.25) / 9),
  );

  let remainingKcal = targetCalories - (targetProteinG * 4 + targetFatG * 9);
  if (remainingKcal < 200) {
    targetFatG = Math.max(
      Math.round(refWeightKg * 0.6),
      Math.round((targetCalories * 0.2) / 9),
    );
    remainingKcal = targetCalories - (targetProteinG * 4 + targetFatG * 9);
  }
  const targetCarbsG = Math.max(50, Math.round(remainingKcal / 4));
  const targetFiberG = Math.min(
    45,
    Math.max(25, Math.round((targetCalories / 1000) * 14)),
  );
  const targetWaterMl = Math.min(
    4500,
    Math.max(2000, Math.round(currentWeightKg * 35)),
  );

  const projectedMilestones: ProjectedMilestone[] = [4, 8, 12].map((week) => ({
    week,
    projectedWeightKg: Number(
      Math.max(30, currentWeightKg + targetRateKgPerWeek * week).toFixed(1),
    ),
    label: `Week ${week} Estimate`,
    isEstimate: true,
  }));

  return {
    bmrKcal,
    tdeeKcal,
    targetCalories,
    targetProteinG,
    targetCarbsG,
    targetFatG,
    targetFiberG,
    targetWaterMl,
    uncertaintyPct,
    calculationMethod: 'MIFFLIN_ST_JEOR',
    bmrAssumption,
    safetyFloorKcal,
    safetyFloorApplied,
    minorAdvisory,
    projectedMilestones,
  };
}

export function extractMilestones(
  goal: TransformationGoal | null | undefined,
): ProjectedMilestone[] {
  if (!goal?.projectedMilestones) {
    return [];
  }
  if (Array.isArray(goal.projectedMilestones)) {
    return goal.projectedMilestones;
  }
  return goal.projectedMilestones.milestones ?? [];
}
