import {
  calculateNetDailyActivityBurn,
  computeWearableHash,
  detectTemporalOverlap,
  estimateCardioCalories,
} from './activity-dedup';

describe('ActivityDedup Domain Engine', () => {
  it('computes deterministic MET calories using bodyWeightKg and flags estimate fallback', () => {
    const withWeight = estimateCardioCalories({
      activityType: 'RUNNING',
      intensity: 'MODERATE',
      durationMinutes: 60,
      bodyWeightKg: 80,
    });
    expect(withWeight.metValue).toBe(8.3);
    expect(withWeight.caloriesBurned).toBe(664);
    expect(withWeight.isCalorieEstimate).toBe(true);
    expect(withWeight.usedReferenceWeightFallback).toBe(false);

    const fallback = estimateCardioCalories({
      activityType: 'WALKING',
      intensity: 'LIGHT',
      durationMinutes: 30,
      bodyWeightKg: null,
    });
    expect(fallback.usedReferenceWeightFallback).toBe(true);
  });

  it('detects >= 50% overlapping cardio intervals and prevents double-counting wearable burn', () => {
    const startA = new Date('2026-12-02T07:00:00Z');
    const endA = new Date('2026-12-02T07:40:00Z');
    const startB = new Date('2026-12-02T07:15:00Z');
    const endB = new Date('2026-12-02T07:45:00Z');

    const overlap = detectTemporalOverlap(startB, endB, [
      { id: 'c-1', startedAt: startA, endedAt: endA },
    ]);
    expect(overlap.hasOverlap).toBe(true);
    expect(overlap.overlappingSessionId).toBe('c-1');
    expect(overlap.overlapMinutes).toBe(25);

    const burn = calculateNetDailyActivityBurn({
      stepsEstimatedKcal: 420,
      includesCardioBurn: true,
      cardioSessions: [{ caloriesBurned: 300 }],
      workoutSessionsBurnedKcal: 200,
    });
    expect(burn.deduplicationApplied).toBe(true);
    expect(burn.deduplicatedActiveCalories).toBe(620); // max(420, 300) + 200
  });

  it('derives deterministic wearable hashes for deduplication', () => {
    const h1 = computeWearableHash({
      source: 'HEALTH_CONNECT',
      externalHash: 'hc-123',
    });
    const h2 = computeWearableHash({
      source: 'HEALTH_CONNECT',
      externalHash: 'hc-123',
    });
    expect(h1).toBeTruthy();
    expect(h1).toBe(h2);
  });
});
