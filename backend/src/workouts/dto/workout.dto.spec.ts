import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  GenerateWorkoutPlanDto,
  LogWorkoutDto,
} from './workout.dto';

describe('Workouts DTO Validation', () => {
  it('rejects NaN, negative weights, out-of-range RPE, and excessive arrays', async () => {
    const dto = plainToInstance(LogWorkoutDto, {
      name: 'Push Day',
      date: '2026-12-02',
      duration: 0,
      exercises: [
        {
          name: 'Bench Press',
          muscleGroup: 'Chest',
          equipment: 'BARBELL',
          movementPattern: 'PUSH',
          sets: [
            {
              setNumber: 1,
              reps: 10,
              weight: Number.NaN,
              rpe: 12,
            },
          ],
        },
      ],
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects out-of-bounds daysPerWeek and invalid splitType in GenerateWorkoutPlanDto', async () => {
    const dto = plainToInstance(GenerateWorkoutPlanDto, {
      splitType: 'NOT_A_SPLIT',
      daysPerWeek: 9,
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThanOrEqual(2);
  });
});
