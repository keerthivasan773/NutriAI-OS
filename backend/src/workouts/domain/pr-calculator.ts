import { PersonalRecordType } from '@prisma/client';

export interface PrCandidateSetInput {
  reps: number;
  weight: number;
  isCompleted: boolean;
}

export interface PrCandidateExerciseInput {
  id: string;
  name: string;
  sets: PrCandidateSetInput[];
}

export interface ExistingPersonalRecordSnapshot {
  exerciseName: string;
  recordType: string;
  value: number;
}

export interface UnlockedPersonalRecord {
  exerciseId: string;
  exerciseName: string;
  recordType: PersonalRecordType;
  value: number;
  previousValue: number | null;
  unit: string;
}

export interface CalorieBurnEstimate {
  caloriesBurned: number;
  isCalorieEstimate: true;
  calorieEstimationMethod: string;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Epley 1RM formula strictly valid for 1..12 reps with positive external weight.
 * Returns null above 12 reps or zero/negative weight to uphold epistemic honesty.
 */
export function calculateEstimated1RmKg(
  weightKg: number,
  reps: number,
): number | null {
  if (!Number.isFinite(weightKg) || !Number.isFinite(reps)) return null;
  if (weightKg <= 0 || reps < 1 || reps > 12) return null;
  if (reps === 1) return round2(weightKg);
  return round2(weightKg * (1 + reps / 30));
}

export function normalizeWeightToKg(
  weight: number,
  weightUnit?: 'KG' | 'LB',
): number {
  if (weightUnit === 'LB') {
    return round2(weight * 0.45359237);
  }
  return round2(weight);
}

export function computeBestMetricsForSets(sets: PrCandidateSetInput[]): {
  maxWeightKg: number | null;
  bestEstimated1RmKg: number | null;
  maxVolumeSetKg: number | null;
} {
  let maxWeightKg: number | null = null;
  let bestEstimated1RmKg: number | null = null;
  let maxVolumeSetKg: number | null = null;

  for (const s of sets) {
    if (!s.isCompleted || s.reps < 1 || s.weight <= 0) {
      continue;
    }

    const w = round2(s.weight);
    if (maxWeightKg === null || w > maxWeightKg) {
      maxWeightKg = w;
    }

    const e1rm = calculateEstimated1RmKg(w, s.reps);
    if (
      e1rm !== null &&
      (bestEstimated1RmKg === null || e1rm > bestEstimated1RmKg)
    ) {
      bestEstimated1RmKg = e1rm;
    }

    const volume = round2(w * s.reps);
    if (maxVolumeSetKg === null || volume > maxVolumeSetKg) {
      maxVolumeSetKg = volume;
    }
  }

  return { maxWeightKg, bestEstimated1RmKg, maxVolumeSetKg };
}

export function evaluateSessionPersonalRecords(
  exercises: PrCandidateExerciseInput[],
  existingRecords: ExistingPersonalRecordSnapshot[],
): UnlockedPersonalRecord[] {
  const bestExisting = new Map<string, number>();
  for (const r of existingRecords) {
    const key = `${r.exerciseName.toLowerCase()}::${r.recordType}`;
    const prev = bestExisting.get(key) ?? -Infinity;
    if (r.value > prev) {
      bestExisting.set(key, r.value);
    }
  }

  const unlocked: UnlockedPersonalRecord[] = [];

  for (const ex of exercises) {
    const metrics = computeBestMetricsForSets(ex.sets);
    const checks: Array<{
      type: PersonalRecordType;
      candidate: number | null;
      unit: string;
    }> = [
      { type: 'MAX_WEIGHT', candidate: metrics.maxWeightKg, unit: 'kg' },
      { type: 'ESTIMATED_1RM', candidate: metrics.bestEstimated1RmKg, unit: 'kg' },
      { type: 'MAX_VOLUME_SET', candidate: metrics.maxVolumeSetKg, unit: 'kg*reps' },
    ];

    for (const check of checks) {
      if (check.candidate === null || check.candidate <= 0) continue;
      const mapKey = `${ex.name.toLowerCase()}::${check.type}`;
      const previous = bestExisting.get(mapKey);

      if (previous === undefined || check.candidate > previous) {
        bestExisting.set(mapKey, check.candidate);
        unlocked.push({
          exerciseId: ex.id,
          exerciseName: ex.name,
          recordType: check.type,
          value: check.candidate,
          previousValue: previous === undefined ? null : round2(previous),
          unit: check.unit,
        });
      }
    }
  }

  return unlocked;
}

export function estimateWorkoutCaloriesKcal(params: {
  durationMinutes: number;
  bodyWeightKg?: number | null;
  hasCardio?: boolean;
  completedSetsCount: number;
}): CalorieBurnEstimate {
  const hasProfileWeight =
    typeof params.bodyWeightKg === 'number' &&
    Number.isFinite(params.bodyWeightKg) &&
    params.bodyWeightKg > 0;
  const weightKg = hasProfileWeight ? (params.bodyWeightKg as number) : 70;
  const durationHours = Math.max(1, params.durationMinutes) / 60;

  // Vigorous resistance training MET ~5.0–6.0 depending on set density & cardio inclusion
  const baseMet = params.hasCardio ? 6.5 : 5.0;
  const densityBonus = params.completedSetsCount >= 12 ? 0.5 : 0;
  const met = baseMet + densityBonus;

  const caloriesBurned = Math.round(met * weightKg * durationHours);
  return {
    caloriesBurned,
    isCalorieEstimate: true,
    calorieEstimationMethod: hasProfileWeight
      ? `MET_COMPENDIUM_${met.toFixed(1)}_PROFILE_WEIGHT`
      : `MET_COMPENDIUM_${met.toFixed(1)}_REFERENCE_70KG`,
  };
}
