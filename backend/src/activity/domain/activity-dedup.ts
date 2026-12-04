import {
  ActivitySource,
  CardioActivityType,
  CardioIntensity,
} from '@prisma/client';
import { createHash } from 'node:crypto';

export const CARDIO_MET_TABLE: Record<
  CardioActivityType,
  Record<CardioIntensity, number>
> = {
  WALKING: { LIGHT: 2.8, MODERATE: 3.5, VIGOROUS: 4.5, MAX_EFFORT: 5.5 },
  RUNNING: { LIGHT: 6.0, MODERATE: 8.3, VIGOROUS: 10.5, MAX_EFFORT: 12.5 },
  CYCLING: { LIGHT: 4.0, MODERATE: 6.8, VIGOROUS: 8.5, MAX_EFFORT: 11.0 },
  SWIMMING: { LIGHT: 4.8, MODERATE: 7.0, VIGOROUS: 9.8, MAX_EFFORT: 11.5 },
  ROWING: { LIGHT: 4.8, MODERATE: 7.0, VIGOROUS: 8.5, MAX_EFFORT: 11.0 },
  HIIT: { LIGHT: 5.0, MODERATE: 8.0, VIGOROUS: 10.0, MAX_EFFORT: 12.0 },
  ELLIPTICAL: { LIGHT: 4.0, MODERATE: 5.0, VIGOROUS: 7.0, MAX_EFFORT: 8.5 },
  STAIR_CLIMBER: { LIGHT: 4.5, MODERATE: 6.5, VIGOROUS: 8.8, MAX_EFFORT: 10.5 },
  SPORTS: { LIGHT: 4.5, MODERATE: 6.5, VIGOROUS: 8.5, MAX_EFFORT: 10.0 },
  OTHER: { LIGHT: 3.5, MODERATE: 5.0, VIGOROUS: 7.0, MAX_EFFORT: 9.0 },
};

export interface IntervalCandidate {
  id: string;
  startedAt: Date;
  endedAt: Date;
  source?: string;
}

export interface TemporalOverlapResult {
  hasOverlap: boolean;
  overlappingSessionId: string | null;
  overlapMinutes: number;
  overlapRatio: number;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function estimateCardioCalories(params: {
  activityType: CardioActivityType;
  intensity: CardioIntensity;
  durationMinutes: number;
  bodyWeightKg?: number | null;
}): {
  metValue: number;
  caloriesBurned: number;
  isCalorieEstimate: true;
  usedReferenceWeightFallback: boolean;
} {
  const hasWeight =
    typeof params.bodyWeightKg === 'number' &&
    Number.isFinite(params.bodyWeightKg) &&
    params.bodyWeightKg > 0;
  const weightKg = hasWeight ? (params.bodyWeightKg as number) : 70;
  const metValue =
    CARDIO_MET_TABLE[params.activityType]?.[params.intensity] ?? 5.0;
  const caloriesBurned = Math.round(
    metValue * weightKg * (Math.max(1, params.durationMinutes) / 60),
  );

  return {
    metValue,
    caloriesBurned,
    isCalorieEstimate: true,
    usedReferenceWeightFallback: !hasWeight,
  };
}

export function estimateStepsCalories(params: {
  steps: number;
  bodyWeightKg?: number | null;
}): {
  estimatedActiveKcal: number;
  isCalorieEstimate: true;
  usedReferenceWeightFallback: boolean;
} {
  const hasWeight =
    typeof params.bodyWeightKg === 'number' &&
    Number.isFinite(params.bodyWeightKg) &&
    params.bodyWeightKg > 0;
  const weightKg = hasWeight ? (params.bodyWeightKg as number) : 70;
  const estimatedActiveKcal = Math.round(
    Math.max(0, params.steps) * 0.04 * (weightKg / 70),
  );
  return {
    estimatedActiveKcal,
    isCalorieEstimate: true,
    usedReferenceWeightFallback: !hasWeight,
  };
}

export function computeWearableHash(params: {
  source: ActivitySource;
  externalHash?: string | null;
  activityType?: CardioActivityType;
  startedAt?: Date;
  durationMinutes?: number;
}): string | null {
  const explicit = params.externalHash?.trim();
  if (explicit) {
    return createHash('sha256')
      .update(`${params.source}:${explicit}`)
      .digest('hex');
  }

  if (
    params.source !== 'MANUAL' &&
    params.activityType &&
    params.startedAt &&
    params.durationMinutes
  ) {
    const minuteBucket = Math.floor(params.startedAt.getTime() / 60000);
    return createHash('sha256')
      .update(
        `${params.source}:${params.activityType}:${minuteBucket}:${params.durationMinutes}`,
      )
      .digest('hex');
  }

  return null;
}

export function detectTemporalOverlap(
  candidateStart: Date,
  candidateEnd: Date,
  existing: IntervalCandidate[],
): TemporalOverlapResult {
  const candStartMs = candidateStart.getTime();
  const candEndMs = candidateEnd.getTime();
  const candDurMs = Math.max(1, candEndMs - candStartMs);

  let worstRatio = 0;
  let worstOverlapMinutes = 0;
  let worstId: string | null = null;

  for (const item of existing) {
    const existStartMs = item.startedAt.getTime();
    const existEndMs = item.endedAt.getTime();
    const overlapMs = Math.max(
      0,
      Math.min(candEndMs, existEndMs) - Math.max(candStartMs, existStartMs),
    );
    if (overlapMs <= 0) continue;

    const existDurMs = Math.max(1, existEndMs - existStartMs);
    const ratio = overlapMs / Math.min(candDurMs, existDurMs);
    if (ratio > worstRatio) {
      worstRatio = ratio;
      worstOverlapMinutes = Math.round(overlapMs / 60000);
      worstId = item.id;
    }
  }

  return {
    hasOverlap: worstRatio >= 0.5,
    overlappingSessionId: worstId,
    overlapMinutes: worstOverlapMinutes,
    overlapRatio: round2(worstRatio),
  };
}

export function calculateNetDailyActivityBurn(params: {
  stepsEstimatedKcal: number;
  includesCardioBurn: boolean;
  cardioSessions: Array<{ caloriesBurned: number; dedupedFromSessionId?: string | null }>;
  workoutSessionsBurnedKcal: number;
}): {
  stepsEstimatedCalories: number;
  cardioEstimatedCalories: number;
  workoutEstimatedCalories: number;
  deduplicatedActiveCalories: number;
  deduplicationApplied: boolean;
  deduplicationNote: string | null;
} {
  const cardioBurn = Math.round(
    params.cardioSessions.reduce((acc, c) => acc + c.caloriesBurned, 0),
  );
  const workoutBurn = Math.round(params.workoutSessionsBurnedKcal);

  if (params.includesCardioBurn && cardioBurn > 0) {
    // Wearable all-day daily activity expenditure already incorporates cardio windows:
    // avoid stacking step-tracker active kcal + discrete cardio burn on top.
    const deduplicated =
      Math.max(params.stepsEstimatedKcal, cardioBurn) + workoutBurn;
    return {
      stepsEstimatedCalories: Math.round(params.stepsEstimatedKcal),
      cardioEstimatedCalories: cardioBurn,
      workoutEstimatedCalories: workoutBurn,
      deduplicatedActiveCalories: deduplicated,
      deduplicationApplied: true,
      deduplicationNote:
        'Daily activity source already includes cardio expenditure; prevented double-counting daily step burn with cardio sessions.',
    };
  }

  return {
    stepsEstimatedCalories: Math.round(params.stepsEstimatedKcal),
    cardioEstimatedCalories: cardioBurn,
    workoutEstimatedCalories: workoutBurn,
    deduplicatedActiveCalories:
      Math.round(params.stepsEstimatedKcal) + cardioBurn + workoutBurn,
    deduplicationApplied: false,
    deduplicationNote: null,
  };
}
