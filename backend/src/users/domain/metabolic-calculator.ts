import { BadRequestException } from '@nestjs/common';
import {
  ActivityLevel,
  BiologicalSex,
  BodyFatEstimationMethod,
  TransformationGoalType,
} from '@prisma/client';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  [ActivityLevel.SEDENTARY]: 1.2,
  [ActivityLevel.LIGHTLY_ACTIVE]: 1.375,
  [ActivityLevel.MODERATELY_ACTIVE]: 1.55,
  [ActivityLevel.VERY_ACTIVE]: 1.725,
  [ActivityLevel.EXTRA_ACTIVE]: 1.9,
};

export interface GoalRateBounds {
  min: number;
  max: number;
  defaultRate: number;
  proteinPerKg: number;
}

export const GOAL_RATE_BOUNDS: Record<TransformationGoalType, GoalRateBounds> = {
  [TransformationGoalType.FAT_LOSS]: {
    min: -1.0,
    max: -0.2,
    defaultRate: -0.5,
    proteinPerKg: 2.0,
  },
  [TransformationGoalType.MUSCLE_GAIN]: {
    min: 0.0,
    max: 0.5,
    defaultRate: 0.25,
    proteinPerKg: 1.8,
  },
  [TransformationGoalType.STRENGTH]: {
    min: 0.0,
    max: 0.5,
    defaultRate: 0.25,
    proteinPerKg: 1.8,
  },
  [TransformationGoalType.LEAN_GAIN]: {
    min: 0.1,
    max: 0.35,
    defaultRate: 0.2,
    proteinPerKg: 1.8,
  },
  [TransformationGoalType.RECOMP]: {
    min: -0.2,
    max: 0.2,
    defaultRate: 0.0,
    proteinPerKg: 2.0,
  },
  [TransformationGoalType.GENERAL_FITNESS]: {
    min: -0.2,
    max: 0.2,
    defaultRate: 0.0,
    proteinPerKg: 1.6,
  },
};

export const BODY_FAT_UNCERTAINTY_DEFAULTS: Record<BodyFatEstimationMethod, number> = {
  [BodyFatEstimationMethod.NAVY_TAPE]: 3.5,
  [BodyFatEstimationMethod.BIA]: 4.0,
  [BodyFatEstimationMethod.CALIPER]: 3.0,
  [BodyFatEstimationMethod.USER_ENTERED]: 5.0,
};

export type BmrAssumption = 'MALE_FORMULA' | 'FEMALE_FORMULA' | 'NEUTRAL_MIDPOINT';

export interface BodyMeasurementInput {
  waistCm?: number | null;
  chestCm?: number | null;
  shouldersCm?: number | null;
  armsCm?: number | null;
  thighsCm?: number | null;
  hipsCm?: number | null;
  neckCm?: number | null;
  estimatedBodyFatPct?: number | null;
  estimationMethod?: BodyFatEstimationMethod | null;
  uncertaintyPct?: number | null;
}

export interface BodyFatEstimateResult {
  estimatedBodyFatPct: number;
  estimationMethod: BodyFatEstimationMethod;
  uncertaintyPct: number;
  disclaimer: string;
}

export interface MetabolicInput {
  age: number;
  sex?: BiologicalSex | null;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  goalType: TransformationGoalType;
  targetRateKgPerWeek?: number | null;
  targetCaloriesOverride?: number | null;
  targetProteinGOverride?: number | null;
  targetCarbsGOverride?: number | null;
  targetFatGOverride?: number | null;
}

export interface ProjectedMilestoneCheckpoint {
  week: number;
  projectedWeightKg: number;
  rangeMinKg: number;
  rangeMaxKg: number;
  label: string;
  isEstimate: true;
}

export interface MetabolicCalculationResult {
  bmrKcal: number;
  tdeeKcal: number;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  targetFiberG: number;
  targetWaterMl: number;
  targetRateKgPerWeek: number;
  effectiveRateKgPerWeek: number;
  calculationMethod: 'MIFFLIN_ST_JEOR';
  bmrAssumption: BmrAssumption;
  uncertaintyPct: number;
  safetyFloorApplied: boolean;
  safetyFloorKcal: number;
  minorAdvisory: boolean;
  projectedMilestones: ProjectedMilestoneCheckpoint[];
}

export class MetabolicCalculator {
  static getSafetyFloorKcal(sex: BiologicalSex | null | undefined, age: number): number {
    if (sex === BiologicalSex.MALE) {
      return 1500;
    }
    if (age < 18) {
      return 1350;
    }
    if (sex === BiologicalSex.FEMALE) {
      return 1200;
    }
    return 1350;
  }

  static calculateNavyBodyFat(params: {
    sex?: BiologicalSex | null;
    heightCm: number;
    waistCm?: number | null;
    neckCm?: number | null;
    hipsCm?: number | null;
  }): number {
    const { sex, heightCm, waistCm, neckCm, hipsCm } = params;

    if (waistCm === undefined || waistCm === null || neckCm === undefined || neckCm === null) {
      throw new BadRequestException(
        'NAVY_TAPE body fat estimation requires waistCm and neckCm measurements',
      );
    }

    if (sex === BiologicalSex.FEMALE) {
      if (hipsCm === undefined || hipsCm === null) {
        throw new BadRequestException(
          'NAVY_TAPE body fat estimation for FEMALE requires waistCm, neckCm, and hipsCm measurements',
        );
      }
      const sumMinusNeck = waistCm + hipsCm - neckCm;
      if (sumMinusNeck <= 0) {
        throw new BadRequestException(
          'Invalid Navy tape measurements: waistCm + hipsCm must exceed neckCm',
        );
      }
      const raw =
        495 /
          (1.29579 -
            0.35004 * Math.log10(sumMinusNeck) +
            0.221 * Math.log10(heightCm)) -
        450;
      return MetabolicCalculator.clampRounded(raw, 3.0, 65.0, 1);
    }

    const waistMinusNeck = waistCm - neckCm;
    if (waistMinusNeck <= 0) {
      throw new BadRequestException(
        'Invalid Navy tape measurements: waistCm must exceed neckCm',
      );
    }
    const raw =
      495 /
        (1.0324 -
          0.19077 * Math.log10(waistMinusNeck) +
          0.15456 * Math.log10(heightCm)) -
      450;
    return MetabolicCalculator.clampRounded(raw, 3.0, 65.0, 1);
  }

  static resolveBodyFatEstimate(
    sex: BiologicalSex | null | undefined,
    heightCm: number,
    measurement?: BodyMeasurementInput | null,
  ): BodyFatEstimateResult | null {
    if (!measurement) {
      return null;
    }

    const { estimationMethod, estimatedBodyFatPct, uncertaintyPct } = measurement;

    if (estimationMethod === BodyFatEstimationMethod.NAVY_TAPE) {
      const bf =
        estimatedBodyFatPct !== undefined && estimatedBodyFatPct !== null
          ? Number(estimatedBodyFatPct.toFixed(1))
          : MetabolicCalculator.calculateNavyBodyFat({
              sex,
              heightCm,
              waistCm: measurement.waistCm,
              neckCm: measurement.neckCm,
              hipsCm: measurement.hipsCm,
            });

      const uncertainty =
        uncertaintyPct !== undefined && uncertaintyPct !== null
          ? uncertaintyPct
          : BODY_FAT_UNCERTAINTY_DEFAULTS[BodyFatEstimationMethod.NAVY_TAPE];

      return {
        estimatedBodyFatPct: bf,
        estimationMethod,
        uncertaintyPct: uncertainty,
        disclaimer: `Estimated body fat (±${uncertainty.toFixed(1)}% via ${estimationMethod}) — not a clinical DEXA measurement.`,
      };
    }

    if (estimatedBodyFatPct !== undefined && estimatedBodyFatPct !== null) {
      const method = estimationMethod ?? BodyFatEstimationMethod.USER_ENTERED;
      const uncertainty =
        uncertaintyPct !== undefined && uncertaintyPct !== null
          ? uncertaintyPct
          : BODY_FAT_UNCERTAINTY_DEFAULTS[method];

      return {
        estimatedBodyFatPct: Number(estimatedBodyFatPct.toFixed(1)),
        estimationMethod: method,
        uncertaintyPct: uncertainty,
        disclaimer: `Estimated body fat (±${uncertainty.toFixed(1)}% via ${method}) — not a clinical DEXA measurement.`,
      };
    }

    return null;
  }

  static calculate(input: MetabolicInput): MetabolicCalculationResult {
    const {
      age,
      sex = null,
      heightCm,
      currentWeightKg,
      targetWeightKg,
      activityLevel,
      goalType,
    } = input;

    const bounds = GOAL_RATE_BOUNDS[goalType];
    const targetRateKgPerWeek =
      input.targetRateKgPerWeek !== undefined && input.targetRateKgPerWeek !== null
        ? input.targetRateKgPerWeek
        : bounds.defaultRate;

    if (
      !Number.isFinite(targetRateKgPerWeek) ||
      targetRateKgPerWeek < bounds.min ||
      targetRateKgPerWeek > bounds.max
    ) {
      throw new BadRequestException(
        `targetRateKgPerWeek for ${goalType} must be between ${bounds.min} and ${bounds.max} kg/week`,
      );
    }

    let sexOffset = -78;
    let bmrAssumption: BmrAssumption = 'NEUTRAL_MIDPOINT';
    let uncertaintyPct = 12;

    if (sex === BiologicalSex.MALE) {
      sexOffset = 5;
      bmrAssumption = 'MALE_FORMULA';
      uncertaintyPct = 10;
    } else if (sex === BiologicalSex.FEMALE) {
      sexOffset = -161;
      bmrAssumption = 'FEMALE_FORMULA';
      uncertaintyPct = 10;
    }

    const bmrKcal = Math.round(10 * currentWeightKg + 6.25 * heightCm - 5 * age + sexOffset);
    const multiplier = ACTIVITY_MULTIPLIERS[activityLevel];
    const tdeeKcal = Math.round(bmrKcal * multiplier);

    const minorAdvisory = age < 18;
    const safetyFloorKcal = MetabolicCalculator.getSafetyFloorKcal(sex, age);

    let targetCalories: number;
    let safetyFloorApplied = false;

    if (input.targetCaloriesOverride !== undefined && input.targetCaloriesOverride !== null) {
      if (!Number.isFinite(input.targetCaloriesOverride)) {
        throw new BadRequestException('targetCalories must be a finite number');
      }
      const roundedOverride = Math.round(input.targetCaloriesOverride);
      if (roundedOverride < safetyFloorKcal) {
        throw new BadRequestException(
          `Target calories (${roundedOverride} kcal) cannot be below safe minimum floor of ${safetyFloorKcal} kcal`,
        );
      }
      targetCalories = roundedOverride;
    } else {
      const dailyAdjustment = (targetRateKgPerWeek * 7700) / 7;
      const rawCalories = Math.round(tdeeKcal + dailyAdjustment);
      if (rawCalories < safetyFloorKcal) {
        targetCalories = safetyFloorKcal;
        safetyFloorApplied = true;
      } else {
        targetCalories = rawCalories;
      }
    }

    const heightM = heightCm / 100;
    const referenceWeightKg = Math.min(currentWeightKg, 28.75 * heightM * heightM);

    let targetProteinG =
      input.targetProteinGOverride !== undefined && input.targetProteinGOverride !== null
        ? Math.round(input.targetProteinGOverride)
        : Math.round(referenceWeightKg * bounds.proteinPerKg);

    let targetFatG =
      input.targetFatGOverride !== undefined && input.targetFatGOverride !== null
        ? Math.round(input.targetFatGOverride)
        : Math.max(
            Math.round(referenceWeightKg * 0.6),
            Math.round((targetCalories * 0.25) / 9),
          );

    const hasManualMacros =
      (input.targetProteinGOverride !== undefined && input.targetProteinGOverride !== null) ||
      (input.targetCarbsGOverride !== undefined && input.targetCarbsGOverride !== null) ||
      (input.targetFatGOverride !== undefined && input.targetFatGOverride !== null);

    let targetCarbsG: number;
    if (input.targetCarbsGOverride !== undefined && input.targetCarbsGOverride !== null) {
      targetCarbsG = Math.round(input.targetCarbsGOverride);
    } else {
      const minCarbsKcal = 50 * 4;
      if (!hasManualMacros && targetProteinG * 4 + targetFatG * 9 > targetCalories - minCarbsKcal) {
        const minFatG = Math.round((targetCalories * 0.22) / 9);
        const maxFatForCarbs = Math.floor((targetCalories - minCarbsKcal - targetProteinG * 4) / 9);
        targetFatG = Math.max(minFatG, Math.min(targetFatG, maxFatForCarbs));
        if (targetProteinG * 4 + targetFatG * 9 > targetCalories - minCarbsKcal) {
          targetProteinG = Math.max(
            0,
            Math.floor((targetCalories - minCarbsKcal - targetFatG * 9) / 4),
          );
        }
      }
      const remainingKcal = targetCalories - targetProteinG * 4 - targetFatG * 9;
      targetCarbsG = hasManualMacros
        ? Math.max(0, Math.round(remainingKcal / 4))
        : Math.max(50, Math.round(remainingKcal / 4));
    }

    const targetFiberG = Math.min(45, Math.max(25, Math.round((targetCalories / 1000) * 14)));
    const targetWaterMl = Math.min(4500, Math.max(2000, Math.round(currentWeightKg * 35)));

    const effectiveRateKgPerWeek = Number((((targetCalories - tdeeKcal) * 7) / 7700).toFixed(2));

    const projectedMilestones = MetabolicCalculator.buildMilestones(
      currentWeightKg,
      targetWeightKg,
      effectiveRateKgPerWeek,
    );

    return {
      bmrKcal,
      tdeeKcal,
      targetCalories,
      targetProteinG,
      targetCarbsG,
      targetFatG,
      targetFiberG,
      targetWaterMl,
      targetRateKgPerWeek,
      effectiveRateKgPerWeek,
      calculationMethod: 'MIFFLIN_ST_JEOR',
      bmrAssumption,
      uncertaintyPct,
      safetyFloorApplied,
      safetyFloorKcal,
      minorAdvisory,
      projectedMilestones,
    };
  }

  private static buildMilestones(
    currentWeightKg: number,
    targetWeightKg: number,
    effectiveRateKgPerWeek: number,
  ): ProjectedMilestoneCheckpoint[] {
    const weeks = [4, 8, 12, 16];
    return weeks.map((week) => {
      const rawDelta = effectiveRateKgPerWeek * week;
      const lowDelta = rawDelta * 0.8;
      const highDelta = rawDelta * 1.2;

      const project = (delta: number): number => {
        const candidate = currentWeightKg + delta;
        if (effectiveRateKgPerWeek < 0 && targetWeightKg < currentWeightKg) {
          return Number(Math.max(targetWeightKg, candidate).toFixed(1));
        }
        if (effectiveRateKgPerWeek > 0 && targetWeightKg > currentWeightKg) {
          return Number(Math.min(targetWeightKg, candidate).toFixed(1));
        }
        return Number(candidate.toFixed(1));
      };

      const projectedWeightKg = project(rawDelta);
      const bandA = project(lowDelta);
      const bandB = project(highDelta);

      return {
        week,
        projectedWeightKg,
        rangeMinKg: Math.min(bandA, bandB),
        rangeMaxKg: Math.max(bandA, bandB),
        label: `Week ${week} Estimate (~${projectedWeightKg} kg)`,
        isEstimate: true,
      };
    });
  }

  private static clampRounded(value: number, min: number, max: number, decimals: number): number {
    const clamped = Math.min(max, Math.max(min, value));
    const factor = 10 ** decimals;
    return Math.round(clamped * factor) / factor;
  }
}
