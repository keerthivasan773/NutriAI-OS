export type DisplayWeightUnit = 'kg' | 'lb';

const LB_PER_KG = 2.2046226218;

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function kgToDisplayWeight(kg: number, unit: DisplayWeightUnit): number {
  if (!Number.isFinite(kg)) return 0;
  if (unit === 'lb') {
    return round1(kg * LB_PER_KG);
  }
  return round2(kg);
}

export function displayWeightToKg(
  displayWeight: number,
  unit: DisplayWeightUnit,
): number {
  if (!Number.isFinite(displayWeight) || displayWeight < 0) return 0;
  if (unit === 'lb') {
    return round2(displayWeight / LB_PER_KG);
  }
  return round2(displayWeight);
}

export function formatWeightFromKg(
  kg: number,
  unit: DisplayWeightUnit,
): string {
  const converted = kgToDisplayWeight(kg, unit);
  const formatted = Number.isInteger(converted)
    ? String(converted)
    : converted.toFixed(1).replace(/\.0$/, '');
  return `${formatted} ${unit}`;
}

export function formatVolumeFromKg(
  volumeKg: number,
  unit: DisplayWeightUnit,
): string {
  const val = unit === 'lb' ? Math.round(volumeKg * LB_PER_KG) : Math.round(volumeKg);
  return `${val.toLocaleString()} ${unit}`;
}

/**
 * Epley 1RM strictly bounded to 1..12 reps with positive external load.
 * Returns null when reps > 12 or weightKg <= 0 so UI never fabricates high-rep estimates.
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

export function calculateSessionVolumeKg(
  exercises: Array<{
    sets: Array<{ weight: number; reps: number; isCompleted: boolean }>;
  }>,
): { completedSets: number; totalVolumeKg: number } {
  let completedSets = 0;
  let totalVolumeKg = 0;
  for (const ex of exercises) {
    for (const s of ex.sets) {
      if (s.isCompleted && s.reps >= 1) {
        completedSets += 1;
        totalVolumeKg += Math.max(0, s.weight) * s.reps;
      }
    }
  }
  return {
    completedSets,
    totalVolumeKg: round2(totalVolumeKg),
  };
}

export function computeRemainingSeconds(
  endsAtMs: number | null,
  nowMs: number = Date.now(),
): number {
  if (!endsAtMs || !Number.isFinite(endsAtMs)) return 0;
  return Math.max(0, Math.ceil((endsAtMs - nowMs) / 1000));
}

export function formatRestCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
