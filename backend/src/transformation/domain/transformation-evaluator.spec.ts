import {
  BiologicalSex,
  TransformationGoalType,
  TransformationStatus,
} from '@prisma/client';
import { evaluateTransformation } from './transformation-evaluator';

describe('TransformationEvaluator', () => {
  it('returns INSUFFICIENT_DATA with zero calorie adjustment when < 2 weigh-ins', () => {
    const res = evaluateTransformation({
      sex: BiologicalSex.MALE,
      age: 28,
      heightCm: 175,
      currentWeightKg: 80,
      goalType: TransformationGoalType.FAT_LOSS,
      targetRateKgPerWeek: -0.5,
      currentTargetCalories: 2100,
      currentProteinG: 160,
      currentCarbsG: 200,
      currentFatG: 65,
      windowDays: 14,
      weightLogs: [{ date: '2026-12-02', weightKg: 80 }],
      nutritionDaysLogged: 5,
      avgCaloriesLogged: 2050,
      avgProteinLogged: 155,
      workoutsCompleted: 3,
      plannedWorkoutsPerWindow: 6,
      avgSteps: 8000,
      avgReadinessScore: 78,
      requiresMedicalAttention: false,
    });

    expect(res.status).toBe(TransformationStatus.INSUFFICIENT_DATA);
    expect(res.hasSufficientData).toBe(false);
    expect(res.observedRateKgPerWeek).toBeNull();
    expect(res.recommendedCalorieDelta).toBe(0);
    expect(res.proposedTargetCalories).toBe(2100);
  });

  it('detects PLATEAU and clamps calorie reduction at female safety floor (1200 kcal)', () => {
    const res = evaluateTransformation({
      sex: BiologicalSex.FEMALE,
      age: 30,
      heightCm: 162,
      currentWeightKg: 64,
      goalType: TransformationGoalType.FAT_LOSS,
      targetRateKgPerWeek: -0.5,
      currentTargetCalories: 1320,
      currentProteinG: 120,
      currentCarbsG: 120,
      currentFatG: 40,
      windowDays: 14,
      weightLogs: [
        { date: '2026-11-18', weightKg: 64.0 },
        { date: '2026-11-25', weightKg: 64.05 },
        { date: '2026-12-02', weightKg: 64.0 },
      ],
      nutritionDaysLogged: 10,
      avgCaloriesLogged: 1310,
      avgProteinLogged: 118,
      workoutsCompleted: 6,
      plannedWorkoutsPerWindow: 6,
      avgSteps: 9000,
      avgReadinessScore: 75,
      requiresMedicalAttention: false,
    });

    expect(res.status).toBe(TransformationStatus.PLATEAU);
    expect(res.safetyFloorApplied).toBe(true);
    expect(res.safetyFloorKcal).toBe(1200);
    expect(res.proposedTargetCalories).toBe(1200);
    expect(res.recommendedCalorieDelta).toBe(-120);
  });

  it('flags TOO_FAST_LOSS and proposes bounded +150 kcal relief', () => {
    const res = evaluateTransformation({
      sex: BiologicalSex.MALE,
      age: 29,
      heightCm: 178,
      currentWeightKg: 82,
      goalType: TransformationGoalType.FAT_LOSS,
      targetRateKgPerWeek: -0.5,
      currentTargetCalories: 1900,
      currentProteinG: 160,
      currentCarbsG: 170,
      currentFatG: 60,
      windowDays: 14,
      weightLogs: [
        { date: '2026-11-25', weightKg: 83.4 },
        { date: '2026-12-02', weightKg: 82.0 },
      ],
      nutritionDaysLogged: 7,
      avgCaloriesLogged: 1850,
      avgProteinLogged: 155,
      workoutsCompleted: 4,
      plannedWorkoutsPerWindow: 4,
      avgSteps: 8500,
      avgReadinessScore: 70,
      requiresMedicalAttention: false,
    });

    expect(res.status).toBe(TransformationStatus.TOO_FAST_LOSS);
    expect(res.recommendedCalorieDelta).toBe(150);
    expect(res.proposedTargetCalories).toBe(2050);
  });

  it('withholds calorie cut on PLATEAU when acute pain / recovery caution is active', () => {
    const res = evaluateTransformation({
      sex: BiologicalSex.MALE,
      age: 32,
      heightCm: 176,
      currentWeightKg: 78,
      goalType: TransformationGoalType.FAT_LOSS,
      targetRateKgPerWeek: -0.5,
      currentTargetCalories: 2000,
      currentProteinG: 155,
      currentCarbsG: 190,
      currentFatG: 65,
      windowDays: 14,
      weightLogs: [
        { date: '2026-11-25', weightKg: 78.0 },
        { date: '2026-12-02', weightKg: 78.0 },
      ],
      nutritionDaysLogged: 6,
      avgCaloriesLogged: 1980,
      avgProteinLogged: 152,
      workoutsCompleted: 3,
      plannedWorkoutsPerWindow: 4,
      avgSteps: 7500,
      avgReadinessScore: 32,
      requiresMedicalAttention: true,
    });

    expect(res.status).toBe(TransformationStatus.PLATEAU);
    expect(res.recommendedCalorieDelta).toBe(0);
    expect(res.proposedTargetCalories).toBe(2000);
  });
});
