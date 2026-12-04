import {
  computeAtwaterKcal,
  sanitizeMealHint,
  verifyAndReconcileMealAnalysis,
  type FoodCatalogCandidate,
} from './food-analysis-verifier';

describe('FoodAnalysisVerifier & Meal Hint Sanitizer', () => {
  const sampleCatalog: FoodCatalogCandidate[] = [
    {
      id: 'cat-paneer',
      name: 'Paneer Tikka',
      aliases: ['cottage cheese tikka', 'grilled paneer'],
      allergens: ['DAIRY'],
      caloriesPer100g: 265,
      proteinPer100g: 18,
      carbsPer100g: 6,
      fatPer100g: 19,
    },
    {
      id: 'cat-roti',
      name: 'Whole Wheat Roti',
      aliases: ['chapati', 'phulka'],
      allergens: ['GLUTEN'],
      caloriesPer100g: 264,
      proteinPer100g: 9,
      carbsPer100g: 52,
      fatPer100g: 2,
    },
  ];

  it('sanitizes control characters and bounds mealHint at 300 chars', () => {
    const clean = sanitizeMealHint('  2x\n\rPaneer\u0007   Tikka\tbowl  ');
    expect(clean).toBe('2x Paneer Tikka bowl');
    expect(sanitizeMealHint('   ')).toBeUndefined();
    expect(sanitizeMealHint('a'.repeat(400))?.length).toBe(300);
  });

  it('computes Atwater energy accurately (4P + 4C + 9F)', () => {
    expect(computeAtwaterKcal(30, 40, 10)).toBe(370);
  });

  it('consolidates duplicate foods, matches full catalog, flags allergens, and checks Atwater consistency', () => {
    const res = verifyAndReconcileMealAnalysis({
      rawFoods: [
        {
          name: 'Paneer Tikka',
          estimatedQuantity: 100,
          unit: 'g',
          calories: 265,
          protein: 18,
          carbs: 6,
          fat: 19,
          confidence: 0.9,
        },
        {
          name: 'Paneer Tikka',
          estimatedQuantity: 50,
          unit: 'g',
          calories: 133,
          protein: 9,
          carbs: 3,
          fat: 9.5,
          confidence: 0.85,
        },
        {
          name: 'Mystery Sauce',
          estimatedQuantity: 30,
          unit: 'g',
          calories: 400, // huge mismatch vs macros (0P, 5C, 2F = 38 kcal)
          protein: 0,
          carbs: 5,
          fat: 2,
          confidence: 0.52,
        },
      ],
      reportedConfidence: 0.78,
      catalog: sampleCatalog,
      userAllergies: ['DAIRY'],
    });

    expect(res.foods).toHaveLength(2);
    expect(res.foods[0].catalogItemId).toBe('cat-paneer');
    expect(res.foods[0].estimatedQuantity).toBe(150);
    expect(res.foods[0].confidence).toBe(0.85);
    expect(res.allergenWarnings).toEqual([
      'Paneer Tikka matches profile allergen (DAIRY)',
    ]);
    // Mystery Sauce adjusted toward Atwater 38 kcal & low-confidence warning added
    expect(res.foods[1].calories).toBe(38);
    expect(res.verificationWarnings.some((w) => w.includes('Atwater') || w.includes('macro balance'))).toBe(true);
    expect(res.verificationWarnings.some((w) => w.includes('Low visual confidence'))).toBe(true);
  });
});
