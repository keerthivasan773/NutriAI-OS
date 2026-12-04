import { EXERCISE_CATALOG_SEED } from '../../exercises/data/exercise-catalog.seed';
import {
  CatalogExerciseCandidate,
  generateWorkoutSplit,
} from './split-generator';

const CANDIDATE_CATALOG: CatalogExerciseCandidate[] = EXERCISE_CATALOG_SEED.map(
  (item, idx) => ({
    id: `seed-${idx + 1}`,
    name: item.name,
    primaryMuscle: item.primaryMuscle,
    secondaryMuscles: item.secondaryMuscles,
    equipment: item.equipment,
    movementPattern: item.movementPattern,
    environment: item.environment,
    difficulty: item.difficulty,
    defaultSets: item.defaultSets,
    defaultRepMin: item.defaultRepMin,
    defaultRepMax: item.defaultRepMax,
    defaultRestSeconds: item.defaultRestSeconds,
    isCompound: item.isCompound,
  }),
);

describe('SplitGenerator Domain Engine', () => {
  it('strictly respects HOME + DUMBBELLS + RESISTANCE_BANDS equipment filter (never picks BARBELL or CABLE_MACHINE)', () => {
    const plan = generateWorkoutSplit({
      splitType: 'UPPER_LOWER',
      daysPerWeek: 4,
      environment: 'HOME',
      experienceLevel: 'BEGINNER',
      availableEquipment: ['DUMBBELLS', 'RESISTANCE_BANDS'],
      goalType: 'MUSCLE_GAIN',
      catalog: CANDIDATE_CATALOG,
    });

    expect(plan.days).toHaveLength(4);
    for (const day of plan.days) {
      expect(day.exercises.length).toBeGreaterThanOrEqual(3);
      const totalSets = day.exercises.reduce((acc, ex) => acc + ex.targetSets, 0);
      expect(totalSets).toBeLessThanOrEqual(12); // Beginner safety cap
      for (const ex of day.exercises) {
        expect(['DUMBBELLS', 'RESISTANCE_BANDS', 'BODYWEIGHT']).toContain(
          ex.equipment,
        );
      }
    }
  });

  it('falls back to BODYWEIGHT exercises when HOME profile has empty availableEquipment', () => {
    const plan = generateWorkoutSplit({
      splitType: 'FULL_BODY',
      daysPerWeek: 3,
      environment: 'HOME',
      experienceLevel: 'BEGINNER',
      availableEquipment: [],
      catalog: CANDIDATE_CATALOG,
    });

    expect(plan.days).toHaveLength(3);
    for (const day of plan.days) {
      for (const ex of day.exercises) {
        expect(ex.equipment).toBe('BODYWEIGHT');
      }
    }
  });

  it('calibrates compound strength rep ranges (4-6 reps) when goalType is STRENGTH', () => {
    const plan = generateWorkoutSplit({
      splitType: 'PUSH_PULL_LEGS',
      daysPerWeek: 3,
      environment: 'GYM',
      experienceLevel: 'INTERMEDIATE',
      availableEquipment: ['FULL_GYM'],
      goalType: 'STRENGTH',
      catalog: CANDIDATE_CATALOG,
    });

    expect(plan.days).toHaveLength(3);
    const firstCompound = plan.days[0].exercises[0];
    expect(firstCompound.repRangeMin).toBe(4);
    expect(firstCompound.repRangeMax).toBe(6);
    expect(firstCompound.restSeconds).toBeGreaterThanOrEqual(150);
  });
});
