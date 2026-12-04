import { evaluateProgressiveOverload } from './progressive-overload';

describe('ProgressiveOverload Domain Engine', () => {
  it('returns INSUFFICIENT_HISTORY with null targets when fewer than 2 completed sessions exist', () => {
    const singleSession = evaluateProgressiveOverload({
      exerciseName: 'Barbell Bench Press',
      sessions: [
        {
          sessionId: 's-1',
          date: '2026-12-01',
          exerciseName: 'Barbell Bench Press',
          sets: [
            { reps: 10, weight: 80, rpe: 7.5, isCompleted: true },
            { reps: 10, weight: 80, rpe: 8.0, isCompleted: true },
          ],
        },
      ],
    });

    expect(singleSession.action).toBe('INSUFFICIENT_HISTORY');
    expect(singleSession.sessionsAnalyzed).toBe(1);
    expect(singleSession.suggestedWeightKg).toBeNull();
    expect(singleSession.suggestedTargetReps).toBeNull();
  });

  it('recommends INCREASE_WEIGHT when top target reps are cleared in 2 consecutive sessions cleanly', () => {
    const res = evaluateProgressiveOverload({
      exerciseName: 'Barbell Bench Press',
      targetRepMin: 8,
      targetRepMax: 10,
      isCompound: true,
      experienceLevel: 'BEGINNER',
      sessions: [
        {
          sessionId: 's-2',
          date: '2026-12-02',
          exerciseName: 'Barbell Bench Press',
          sets: [
            { reps: 10, weight: 80, rpe: 7.5, isCompleted: true },
            { reps: 10, weight: 80, rpe: 7.5, isCompleted: true },
          ],
        },
        {
          sessionId: 's-1',
          date: '2026-11-28',
          exerciseName: 'Barbell Bench Press',
          sets: [
            { reps: 10, weight: 80, rpe: 8.0, isCompleted: true },
            { reps: 10, weight: 80, rpe: 8.0, isCompleted: true },
          ],
        },
      ],
    });

    expect(res.action).toBe('INCREASE_WEIGHT');
    expect(res.suggestedWeightKg).toBe(82.5);
    expect(res.evidence).toHaveLength(2);
    expect(res.evidence[0].date).toBe('2026-12-02');
  });

  it('recommends INCREASE_REPS when operating within rep range cleanly below targetRepMax', () => {
    const res = evaluateProgressiveOverload({
      exerciseName: 'Incline Dumbbell Press',
      targetRepMin: 8,
      targetRepMax: 12,
      sessions: [
        {
          sessionId: 's-2',
          date: '2026-12-02',
          exerciseName: 'Incline Dumbbell Press',
          sets: [
            { reps: 9, weight: 25, rpe: 7.5, isCompleted: true },
            { reps: 9, weight: 25, rpe: 8.0, isCompleted: true },
          ],
        },
        {
          sessionId: 's-1',
          date: '2026-11-29',
          exerciseName: 'Incline Dumbbell Press',
          sets: [
            { reps: 8, weight: 25, rpe: 8.0, isCompleted: true },
            { reps: 8, weight: 25, rpe: 8.0, isCompleted: true },
          ],
        },
      ],
    });

    expect(res.action).toBe('INCREASE_REPS');
    expect(res.suggestedWeightKg).toBe(25);
    expect(res.suggestedTargetReps).toBe(10);
  });

  it('recommends REDUCE_VOLUME when >= 50% of latest working sets fail rep floor at high RPE', () => {
    const res = evaluateProgressiveOverload({
      exerciseName: 'Barbell Back Squat',
      targetRepMin: 8,
      targetRepMax: 10,
      sessions: [
        {
          sessionId: 's-2',
          date: '2026-12-02',
          exerciseName: 'Barbell Back Squat',
          sets: [
            { reps: 6, weight: 100, rpe: 9.0, isCompleted: true },
            { reps: 5, weight: 100, rpe: 9.0, isCompleted: true },
          ],
        },
        {
          sessionId: 's-1',
          date: '2026-11-28',
          exerciseName: 'Barbell Back Squat',
          sets: [
            { reps: 8, weight: 100, rpe: 8.5, isCompleted: true },
            { reps: 8, weight: 100, rpe: 8.5, isCompleted: true },
          ],
        },
      ],
    });

    expect(res.action).toBe('REDUCE_VOLUME');
  });

  it('recommends RECOVERY_DELOAD on >= 10% estimated 1RM drop', () => {
    const res = evaluateProgressiveOverload({
      exerciseName: 'Barbell Back Squat',
      targetRepMin: 5,
      targetRepMax: 8,
      sessions: [
        {
          sessionId: 's-2',
          date: '2026-12-02',
          exerciseName: 'Barbell Back Squat',
          sets: [{ reps: 5, weight: 80, rpe: 9.5, isCompleted: true }],
        },
        {
          sessionId: 's-1',
          date: '2026-11-28',
          exerciseName: 'Barbell Back Squat',
          sets: [{ reps: 5, weight: 100, rpe: 8.5, isCompleted: true }],
        },
      ],
    });

    expect(res.action).toBe('RECOVERY_DELOAD');
    expect(res.suggestedWeightKg).toBe(72);
  });
});
