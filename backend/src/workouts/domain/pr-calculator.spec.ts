import {
  calculateEstimated1RmKg,
  computeBestMetricsForSets,
  estimateWorkoutCaloriesKcal,
  evaluateSessionPersonalRecords,
  normalizeWeightToKg,
} from './pr-calculator';

describe('PR Calculator & Calorie Estimate Domain Engine', () => {
  it('computes Epley 1RM strictly within 1..12 reps and returns null above 12 reps', () => {
    expect(calculateEstimated1RmKg(100, 1)).toBe(100);
    expect(calculateEstimated1RmKg(80, 5)).toBe(93.33);
    expect(calculateEstimated1RmKg(60, 15)).toBeNull();
    expect(calculateEstimated1RmKg(0, 10)).toBeNull();
  });

  it('normalizes LB inputs to canonical KG while keeping KG untouched', () => {
    expect(normalizeWeightToKg(135, 'LB')).toBe(61.23);
    expect(normalizeWeightToKg(80, 'KG')).toBe(80);
  });

  it('excludes uncompleted sets and >12-rep Epley PR candidates during session PR evaluation', () => {
    const unlocked = evaluateSessionPersonalRecords(
      [
        {
          id: 'ex-1',
          name: 'Barbell Bench Press',
          sets: [
            { reps: 5, weight: 80, isCompleted: true }, // e1RM 93.33
            { reps: 15, weight: 60, isCompleted: true }, // excluded from e1RM (reps > 12)
            { reps: 1, weight: 120, isCompleted: false }, // uncompleted -> ignored
          ],
        },
      ],
      [],
    );

    const maxW = unlocked.find((u) => u.recordType === 'MAX_WEIGHT');
    const e1rm = unlocked.find((u) => u.recordType === 'ESTIMATED_1RM');
    const maxVol = unlocked.find((u) => u.recordType === 'MAX_VOLUME_SET');

    expect(maxW?.value).toBe(80);
    expect(e1rm?.value).toBe(93.33);
    expect(maxVol?.value).toBe(900); // 60 * 15
  });

  it('skips PR evaluation when candidate does not beat existing record', () => {
    const metrics = computeBestMetricsForSets([
      { reps: 5, weight: 80, isCompleted: true },
    ]);
    expect(metrics.maxWeightKg).toBe(80);

    const unlocked = evaluateSessionPersonalRecords(
      [
        {
          id: 'ex-1',
          name: 'Barbell Bench Press',
          sets: [{ reps: 5, weight: 80, isCompleted: true }],
        },
      ],
      [
        {
          exerciseName: 'Barbell Bench Press',
          recordType: 'MAX_WEIGHT',
          value: 90,
        },
        {
          exerciseName: 'Barbell Bench Press',
          recordType: 'ESTIMATED_1RM',
          value: 105,
        },
        {
          exerciseName: 'Barbell Bench Press',
          recordType: 'MAX_VOLUME_SET',
          value: 500,
        },
      ],
    );
    expect(unlocked).toHaveLength(0);
  });

  it('tags calorie burn deterministically as an estimate', () => {
    const res = estimateWorkoutCaloriesKcal({
      durationMinutes: 60,
      bodyWeightKg: 80,
      hasCardio: false,
      completedSetsCount: 15,
    });
    expect(res.caloriesBurned).toBe(440);
    expect(res.isCalorieEstimate).toBe(true);
    expect(res.calorieEstimationMethod).toContain('PROFILE_WEIGHT');
  });
});
