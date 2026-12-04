import { GroceryCategory, MealType } from '@prisma/client';
import { SubstitutionFoodCandidate } from '../../foods/domain/macro-substitution';
import {
  buildSafeFallbackSlotFromCatalog,
  consolidateGroceries,
  isSlotSafeForUser,
} from './meal-plan-validator';

describe('MealPlanValidator & Grocery Consolidator', () => {
  it('blocks Peanut Butter and Paneer slots when user has PEANUTS & DAIRY allergies', () => {
    const peanutSlot = {
      slotType: MealType.EVENING_SNACK,
      title: 'Protein Toast with Spread',
      calories: 300,
      proteinG: 12,
      carbsG: 30,
      fatG: 14,
      prepMinutes: 10,
      ingredients: [{ name: 'Peanut Butter', quantity: 30, unit: 'g' }],
    };

    expect(isSlotSafeForUser(peanutSlot, ['PEANUTS'], ['VEGETARIAN'], 30)).toBe(false);

    const dairySlot = {
      slotType: MealType.DINNER,
      title: 'Palak Paneer Bowl',
      calories: 500,
      proteinG: 24,
      carbsG: 40,
      fatG: 22,
      prepMinutes: 25,
      ingredients: [{ name: 'Paneer', quantity: 150, unit: 'g' }],
    };

    expect(isSlotSafeForUser(dairySlot, ['DAIRY'], ['VEGETARIAN'], 30)).toBe(false);
  });

  it('allows Soy Milk for DAIRY-allergic users while rejecting Tofu for SOY allergy', () => {
    const soyLatteSlot = {
      slotType: MealType.BREAKFAST,
      title: 'Oats with Soy Milk',
      calories: 380,
      proteinG: 16,
      carbsG: 54,
      fatG: 9,
      prepMinutes: 10,
      ingredients: [{ name: 'Soy Milk', quantity: 250, unit: 'ml' }],
    };

    expect(isSlotSafeForUser(soyLatteSlot, ['DAIRY'], ['VEGAN'], 30)).toBe(true);
    expect(isSlotSafeForUser(soyLatteSlot, ['SOY'], ['VEGAN'], 30)).toBe(false);

    const cheeseSlot = {
      slotType: MealType.LUNCH,
      title: 'Grilled Toast with Mozzarella Cheese',
      calories: 400,
      proteinG: 18,
      carbsG: 42,
      fatG: 16,
      prepMinutes: 15,
      ingredients: [{ name: 'Mozzarella Cheese', quantity: 50, unit: 'g' }],
    };
    expect(isSlotSafeForUser(cheeseSlot, [], ['VEGAN'], 30)).toBe(false);
    expect(isSlotSafeForUser({ ...cheeseSlot, title: 'Sesame Tahini Bowl', ingredients: [{ name: 'Tahini', quantity: 20, unit: 'g' }] }, ['SESAME'], ['VEGAN'], 30)).toBe(false);
  });

  it('builds a safe fallback slot from FoodCatalogItem candidates without violating dietary/allergy rules', () => {
    const catalog: SubstitutionFoodCandidate[] = [
      {
        id: '1',
        name: 'Paneer Tikka',
        aliases: [],
        cuisine: 'NORTH_INDIAN',
        category: 'PROTEIN',
        caloriesPer100g: 260,
        proteinPer100g: 18,
        carbsPer100g: 4,
        fatPer100g: 19,
        fiberPer100g: null,
        allergens: ['DAIRY'],
        dietaryTags: ['VEGETARIAN'],
        commonServings: [],
        isVerified: true,
      },
      {
        id: '2',
        name: 'Moong Dal Khichdi',
        aliases: [],
        cuisine: 'PAN_INDIAN',
        category: 'GRAINS_PULSES',
        caloriesPer100g: 120,
        proteinPer100g: 6,
        carbsPer100g: 19,
        fatPer100g: 2,
        fiberPer100g: 3,
        allergens: [],
        dietaryTags: ['VEGETARIAN', 'VEGAN'],
        commonServings: [],
        isVerified: true,
      },
    ];

    const fallback = buildSafeFallbackSlotFromCatalog(
      catalog,
      MealType.DINNER,
      480,
      'PAN_INDIAN',
      ['DAIRY'],
      ['VEGAN'],
      0,
    );

    expect(fallback).not.toBeNull();
    expect(fallback?.title).toBe('Moong Dal Khichdi');
  });

  it('consolidates identical ingredients across days cleanly by category and unit', () => {
    const items = consolidateGroceries([
      {
        ingredients: [
          { name: 'Yellow Moong Dal', quantity: 60, unit: 'g', category: GroceryCategory.GRAINS_PULSES },
          { name: 'Spinach', quantity: 100, unit: 'g', category: GroceryCategory.PRODUCE },
        ],
      },
      {
        ingredients: [
          { name: 'yellow moong dal', quantity: 60, unit: 'g', category: GroceryCategory.GRAINS_PULSES },
        ],
      },
    ]);

    expect(items).toHaveLength(2);
    const dal = items.find((i) => i.name.toLowerCase().includes('moong'));
    expect(dal?.quantity).toBe(120);
    expect(dal?.category).toBe(GroceryCategory.GRAINS_PULSES);
  });
});
