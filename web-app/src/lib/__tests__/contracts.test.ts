import { describe, expect, it } from 'vitest';
import { formatLocalDateYYYYMMDD, formatWeight } from '@/lib/utils';
import {
  DailyNutritionResponseSchema,
  WorkoutCoachRecommendationSchema,
} from '@/lib/contracts/api';

describe('Utils & Contracts', () => {
  it('formats local date strictly as YYYY-MM-DD without UTC day shift', () => {
    const lateNight = new Date(2026, 8, 3, 23, 55, 0);
    expect(formatLocalDateYYYYMMDD(lateNight)).toBe('2026-09-03');
  });

  it('converts weight cleanly between kg and lb', () => {
    expect(formatWeight(75, 'kg')).toBe('75.0 kg');
    expect(formatWeight(75, 'lb')).toBe('165.3 lb');
  });

  it('validates NestJS GET /nutrition/daily payload structure', () => {
    const parsed = DailyNutritionResponseSchema.parse({
      date: '2026-12-02T00:00:00.000Z',
      summary: {
        totalCalories: 1650,
        totalProtein: 85,
        totalCarbs: 180,
        totalFat: 55,
      },
      goals: {
        calories: 2200,
        protein: 160,
        carbohydrates: 240,
        fat: 70,
        fiber: 30,
        sugar: 50,
        sodium: 2300,
        water: 2500,
      },
      meals: [
        {
          id: 'meal-1',
          mealType: 'LUNCH',
          timestamp: '2026-12-02T12:30:00.000Z',
          foods: [
            {
              id: 'food-1',
              name: 'Paneer Bhurji',
              calories: 420,
              protein: 28,
              carbohydrates: 12,
              fat: 28,
              servingSize: 1,
              servingUnit: 'katori',
            },
          ],
        },
      ],
      waterLogs: [
        { amount: 500, unit: 'ml', timestamp: '2026-12-02T09:00:00.000Z' },
      ],
    });

    expect(parsed.meals[0]?.foods[0]?.carbohydrates).toBe(12);
    expect(parsed.waterLogs[0]?.amount).toBe(500);
  });

  it('validates NestJS POST /ai/workout/coach payload structure', () => {
    const parsed = WorkoutCoachRecommendationSchema.parse({
      title: 'Upper Body Strength Focus',
      summary: 'Progressive upper-body session.',
      focus: 'STRENGTH',
      estimatedDurationMinutes: 45,
      exercises: [
        {
          name: 'Barbell Bench Press',
          muscleGroup: 'Chest',
          equipment: 'Barbell',
          movementPattern: 'Push',
          recommendedSets: 4,
          recommendedReps: '6-8',
          targetRpe: 8,
          restSeconds: 120,
          reasoning: 'Builds pressing strength.',
        },
      ],
      progressionNotes: ['Add 2.5kg when RPE < 8.5'],
      safetyWarnings: ['Warm up shoulders thoroughly.'],
      confidence: 0.92,
    });

    expect(parsed.exercises).toHaveLength(1);
    expect(parsed.confidence).toBe(0.92);
  });
});
