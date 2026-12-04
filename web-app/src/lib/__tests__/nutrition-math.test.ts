import { describe, expect, it } from 'vitest';
import {
  buildLocalDateTimestamp,
  calculateMacroSplitPct,
  calculateMealSubtotals,
  calculateRecipePerServing,
  formatNullableNutrient,
  scaleCatalogFoodMacros,
  shiftLocalDateYYYYMMDD,
} from '@/lib/nutrition-math';

describe('nutrition-math', () => {
  it('scales catalog food macros accurately across household serving weights and quantities', () => {
    const dalTadka = {
      caloriesPer100g: 110,
      proteinPer100g: 6.2,
      carbsPer100g: 14.0,
      fatPer100g: 3.4,
      fiberPer100g: 3.2,
      sugarPer100g: null,
      sodiumMgPer100g: null,
    };

    const scaled = scaleCatalogFoodMacros(dalTadka, 150, 1.5);
    expect(scaled.totalGrams).toBe(225);
    expect(scaled.calories).toBe(248);
    expect(scaled.protein).toBe(14);
    expect(scaled.carbs).toBe(31.5);
    expect(scaled.fat).toBe(7.7);
    expect(scaled.fiber).toBe(7.2);
    expect(scaled.sugar).toBeNull();
    expect(scaled.sodium).toBeNull();
  });

  it('preserves null micronutrients in meal subtotals unless at least one item measures them', () => {
    const unmeasured = calculateMealSubtotals([
      {
        calories: 320,
        protein: 20,
        carbs: 30,
        fat: 12,
        fiber: null,
        sugar: null,
        sodium: null,
      },
    ]);

    expect(unmeasured.calories).toBe(320);
    expect(unmeasured.fiber).toBeNull();
    expect(unmeasured.sugar).toBeNull();
    expect(unmeasured.sodium).toBeNull();

    const mixed = calculateMealSubtotals([
      {
        calories: 200,
        protein: 10,
        carbohydrates: 20,
        fat: 8,
        fiber: null,
      },
      {
        calories: 150,
        protein: 6,
        carbs: 25,
        fat: 3,
        fiber: 4.5,
      },
    ]);

    expect(mixed.carbs).toBe(45);
    expect(mixed.fiber).toBe(4.5);
    expect(mixed.sugar).toBeNull();
  });

  it('computes per-serving recipe nutrition and guards zero/negative servings', () => {
    const perServing = calculateRecipePerServing(
      [
        {
          grams: 200,
          caloriesPer100g: 265,
          proteinPer100g: 18,
          carbsPer100g: 3,
          fatPer100g: 20,
          fiberPer100g: 0,
        },
        {
          grams: 100,
          caloriesPer100g: 120,
          proteinPer100g: 8,
          carbsPer100g: 20,
          fatPer100g: 1,
          fiberPer100g: 5,
        },
      ],
      2,
    );

    expect(perServing.caloriesPerServing).toBe(325);
    expect(perServing.proteinPerServing).toBe(22);
    expect(perServing.carbsPerServing).toBe(13);
    expect(perServing.fatPerServing).toBe(20.5);
    expect(perServing.fiberPerServing).toBe(2.5);

    const zeroServings = calculateRecipePerServing(
      [
        {
          grams: 100,
          caloriesPer100g: 100,
          proteinPer100g: 10,
          carbsPer100g: 10,
          fatPer100g: 2,
          fiberPer100g: null,
        },
      ],
      0,
    );
    expect(zeroServings.caloriesPerServing).toBe(0);
    expect(zeroServings.fiberPerServing).toBeNull();
  });

  it('computes macro split percentages summing to 100%', () => {
    const split = calculateMacroSplitPct({ protein: 150, carbs: 200, fat: 65 });
    expect(split.protein + split.carbs + split.fat).toBe(100);
    expect(split.protein).toBeGreaterThan(25);

    expect(calculateMacroSplitPct({ protein: 0, carbs: 0, fat: 0 })).toEqual({
      protein: 0,
      carbs: 0,
      fat: 0,
    });
  });

  it('builds UTC-day-safe timestamps and shifts local YYYY-MM-DD dates cleanly', () => {
    const ts = buildLocalDateTimestamp('2026-12-02', new Date(2026, 11, 2, 1, 15, 5));
    expect(ts).toBe('2026-12-02T01:15:05.000Z');
    expect(shiftLocalDateYYYYMMDD('2026-12-01', -1)).toBe('2026-11-30');
    expect(shiftLocalDateYYYYMMDD('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('formats null or unmeasured micronutrients as --', () => {
    expect(formatNullableNutrient(null, 'g')).toBe('--');
    expect(formatNullableNutrient(undefined, 'mg')).toBe('--');
    expect(formatNullableNutrient(Number.NaN, 'g')).toBe('--');
    expect(formatNullableNutrient(6.4, 'g', 1)).toBe('6.4g');
    expect(formatNullableNutrient(420, 'mg', 0)).toBe('420mg');
  });
});
