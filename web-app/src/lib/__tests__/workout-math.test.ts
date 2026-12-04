import { describe, expect, it } from 'vitest';
import {
  calculateEstimated1RmKg,
  calculateSessionVolumeKg,
  computeRemainingSeconds,
  displayWeightToKg,
  formatRestCountdown,
  formatWeightFromKg,
  kgToDisplayWeight,
} from '@/lib/workout-math';

describe('workout-math utilities', () => {
  it('converts between KG and LB deterministically without double-conversion', () => {
    expect(displayWeightToKg(135, 'lb')).toBe(61.23);
    expect(kgToDisplayWeight(61.23, 'lb')).toBe(135);
    expect(formatWeightFromKg(80, 'kg')).toBe('80 kg');
  });

  it('bounds Epley 1RM strictly to 1..12 reps and returns null above 12 reps', () => {
    expect(calculateEstimated1RmKg(100, 1)).toBe(100);
    expect(calculateEstimated1RmKg(80, 5)).toBe(93.33);
    expect(calculateEstimated1RmKg(60, 15)).toBeNull();
    expect(calculateEstimated1RmKg(0, 10)).toBeNull();
  });

  it('sums completed set volume accurately', () => {
    const out = calculateSessionVolumeKg([
      {
        sets: [
          { weight: 80, reps: 10, isCompleted: true },
          { weight: 80, reps: 10, isCompleted: false },
        ],
      },
    ]);
    expect(out.completedSets).toBe(1);
    expect(out.totalVolumeKg).toBe(800);
  });

  it('computes wall-clock remaining rest timer seconds cleanly', () => {
    expect(computeRemainingSeconds(10_000, 3_500)).toBe(7);
    expect(computeRemainingSeconds(10_000, 12_000)).toBe(0);
    expect(formatRestCountdown(90)).toBe('01:30');
    expect(formatRestCountdown(0)).toBe('00:00');
  });
});
