import { DietaryTag, FoodCuisine } from './food.types';
import {
  MacroSubstitutionEngine,
  SubstitutionFoodCandidate,
} from './macro-substitution';

describe('MacroSubstitutionEngine', () => {
  const paneer: SubstitutionFoodCandidate = {
    id: 'food-paneer',
    name: 'Paneer (Indian Cottage Cheese)',
    aliases: ['Malai Paneer', 'Chhena'],
    cuisine: FoodCuisine.NORTH_INDIAN,
    category: 'DAIRY',
    caloriesPer100g: 265,
    proteinPer100g: 18.3,
    carbsPer100g: 3.2,
    fatPer100g: 20.5,
    fiberPer100g: 0,
    allergens: ['DAIRY'],
    dietaryTags: [DietaryTag.VEGETARIAN, DietaryTag.GLUTEN_FREE, DietaryTag.HIGH_PROTEIN],
    commonServings: [{ label: '100g', unit: 'g', grams: 100, isDefault: true }],
    isVerified: true,
  };

  const tofu: SubstitutionFoodCandidate = {
    id: 'food-tofu',
    name: 'Firm Tofu',
    aliases: ['Bean Curd'],
    cuisine: FoodCuisine.GLOBAL,
    category: 'PROTEIN',
    caloriesPer100g: 144,
    proteinPer100g: 15.8,
    carbsPer100g: 2.8,
    fatPer100g: 8.7,
    fiberPer100g: 2.3,
    allergens: ['SOY'],
    dietaryTags: [
      DietaryTag.VEGETARIAN,
      DietaryTag.VEGAN,
      DietaryTag.GLUTEN_FREE,
      DietaryTag.DAIRY_FREE,
      DietaryTag.HIGH_PROTEIN,
    ],
    commonServings: [{ label: '100g', unit: 'g', grams: 100, isDefault: true }],
    isVerified: true,
  };

  const soyaChunks: SubstitutionFoodCandidate = {
    id: 'food-soya',
    name: 'Soya Chunks (Boiled)',
    aliases: ['Nutrela', 'Meal Maker'],
    cuisine: FoodCuisine.PAN_INDIAN,
    category: 'PROTEIN',
    caloriesPer100g: 118,
    proteinPer100g: 18.2,
    carbsPer100g: 10.5,
    fatPer100g: 0.4,
    fiberPer100g: 4.5,
    allergens: ['SOY'],
    dietaryTags: [
      DietaryTag.VEGETARIAN,
      DietaryTag.VEGAN,
      DietaryTag.GLUTEN_FREE,
      DietaryTag.DAIRY_FREE,
      DietaryTag.HIGH_PROTEIN,
    ],
    commonServings: [{ label: '1 katori', unit: 'katori', grams: 100, isDefault: true }],
    isVerified: true,
  };

  const roastedPeanuts: SubstitutionFoodCandidate = {
    id: 'food-peanuts',
    name: 'Roasted Peanuts',
    aliases: ['Singdana', 'Moongphali'],
    cuisine: FoodCuisine.PAN_INDIAN,
    category: 'NUTS_SEEDS',
    caloriesPer100g: 585,
    proteinPer100g: 24.4,
    carbsPer100g: 21.3,
    fatPer100g: 49.7,
    fiberPer100g: 8.4,
    allergens: ['PEANUTS'],
    dietaryTags: [
      DietaryTag.VEGETARIAN,
      DietaryTag.VEGAN,
      DietaryTag.GLUTEN_FREE,
      DietaryTag.DAIRY_FREE,
      DietaryTag.HIGH_PROTEIN,
    ],
    commonServings: [{ label: '1 handful', unit: 'handful', grams: 30, isDefault: true }],
    isVerified: true,
  };

  const peanutAliasUnmarked: SubstitutionFoodCandidate = {
    id: 'food-poha-unmarked',
    name: 'Kanda Poha',
    aliases: ['Poha with Singdana'],
    cuisine: FoodCuisine.PAN_INDIAN,
    category: 'PREPARED_DISH',
    caloriesPer100g: 152,
    proteinPer100g: 3.8,
    carbsPer100g: 25.4,
    fatPer100g: 4.1,
    fiberPer100g: 1.6,
    allergens: [],
    dietaryTags: [DietaryTag.VEGETARIAN, DietaryTag.VEGAN, DietaryTag.GLUTEN_FREE, DietaryTag.DAIRY_FREE],
    commonServings: [{ label: '1 bowl', unit: 'bowl', grams: 180, isDefault: true }],
    isVerified: true,
  };

  const chickenBreast: SubstitutionFoodCandidate = {
    id: 'food-chicken',
    name: 'Grilled Chicken Breast',
    aliases: ['Chicken Breast'],
    cuisine: FoodCuisine.GLOBAL,
    category: 'PROTEIN',
    caloriesPer100g: 165,
    proteinPer100g: 31.0,
    carbsPer100g: 0,
    fatPer100g: 3.6,
    fiberPer100g: 0,
    allergens: [],
    dietaryTags: [
      DietaryTag.NON_VEG,
      DietaryTag.GLUTEN_FREE,
      DietaryTag.DAIRY_FREE,
      DietaryTag.HIGH_PROTEIN,
    ],
    commonServings: [{ label: '100g', unit: 'g', grams: 100, isDefault: true }],
    isVerified: true,
  };

  const boiledEgg: SubstitutionFoodCandidate = {
    id: 'food-egg',
    name: 'Boiled Whole Egg',
    aliases: ['Anda'],
    cuisine: FoodCuisine.GLOBAL,
    category: 'PROTEIN',
    caloriesPer100g: 155,
    proteinPer100g: 12.6,
    carbsPer100g: 1.1,
    fatPer100g: 10.6,
    fiberPer100g: 0,
    allergens: ['EGGS'],
    dietaryTags: [
      DietaryTag.EGGETARIAN,
      DietaryTag.GLUTEN_FREE,
      DietaryTag.DAIRY_FREE,
      DietaryTag.HIGH_PROTEIN,
    ],
    commonServings: [{ label: '1 large egg', unit: 'piece', grams: 50, isDefault: true }],
    isVerified: true,
  };

  const besanChilla: SubstitutionFoodCandidate = {
    id: 'food-besan',
    name: 'Besan Chilla',
    aliases: ['Chickpea Flour Crepe'],
    cuisine: FoodCuisine.NORTH_INDIAN,
    category: 'PREPARED_DISH',
    caloriesPer100g: 178,
    proteinPer100g: 9.2,
    carbsPer100g: 22.0,
    fatPer100g: 5.6,
    fiberPer100g: 4.5,
    allergens: [],
    dietaryTags: [
      DietaryTag.VEGETARIAN,
      DietaryTag.VEGAN,
      DietaryTag.GLUTEN_FREE,
      DietaryTag.DAIRY_FREE,
      DietaryTag.HIGH_PROTEIN,
    ],
    commonServings: [{ label: '1 chilla', unit: 'piece', grams: 75, isDefault: true }],
    isVerified: true,
  };

  const allCandidates = [
    paneer,
    tofu,
    soyaChunks,
    roastedPeanuts,
    peanutAliasUnmarked,
    chickenBreast,
    boiledEgg,
    besanChilla,
  ];

  it('excludes source food and filters allergies using stem and synonym matching', () => {
    const result = MacroSubstitutionEngine.findSubstitutes({
      sourceFood: paneer,
      sourceGrams: 100,
      candidates: allCandidates,
      userProfile: {
        allergies: ['peanut', 'dairy'],
        dietaryPreferences: ['VEGETARIAN'],
        regionalCuisine: 'PAN_INDIAN',
        onboardingCompletedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      goal: 'protein',
      limit: 10,
    });

    const ids = result.substitutes.map((s) => s.foodItemId);
    expect(ids).not.toContain(paneer.id);
    expect(ids).not.toContain(roastedPeanuts.id);
    expect(ids).not.toContain(peanutAliasUnmarked.id);
    expect(ids).not.toContain(chickenBreast.id);
    expect(ids).not.toContain(boiledEgg.id);
    expect(ids).toContain(tofu.id);
    expect(ids).toContain(soyaChunks.id);
    expect(result.allergenProfileIncomplete).toBe(false);
    expect(result.allergenWarning).toBeNull();
  });

  it('enforces VEGAN, DAIRY_FREE, and GLUTEN_FREE dietary preferences strictly', () => {
    const dairyAndGlutenCandidate: SubstitutionFoodCandidate = {
      ...besanChilla,
      id: 'food-roti',
      name: 'Whole Wheat Roti',
      aliases: ['Chapati'],
      allergens: ['GLUTEN'],
      dietaryTags: [DietaryTag.VEGETARIAN, DietaryTag.VEGAN, DietaryTag.DAIRY_FREE],
    };

    const result = MacroSubstitutionEngine.findSubstitutes({
      sourceFood: paneer,
      candidates: [...allCandidates, dairyAndGlutenCandidate],
      userProfile: {
        allergies: ['SOY', 'PEANUTS'],
        dietaryPreferences: ['VEGAN', 'GLUTEN_FREE', 'DAIRY_FREE'],
        onboardingCompletedAt: new Date(),
      },
    });

    const ids = result.substitutes.map((s) => s.foodItemId);
    expect(ids).toEqual([besanChilla.id]);
  });

  it('allows EGGETARIAN to include eggs while excluding NON_VEG meat', () => {
    const result = MacroSubstitutionEngine.findSubstitutes({
      sourceFood: paneer,
      candidates: [paneer, chickenBreast, boiledEgg, besanChilla],
      userProfile: {
        allergies: ['DAIRY'],
        dietaryPreferences: ['EGGETARIAN'],
        onboardingCompletedAt: new Date(),
      },
    });

    const ids = result.substitutes.map((s) => s.foodItemId);
    expect(ids).toContain(boiledEgg.id);
    expect(ids).toContain(besanChilla.id);
    expect(ids).not.toContain(chickenBreast.id);
  });

  it('scales suggestedGrams to nearest 5g clamped within [25, 500]', () => {
    const lowCalHighVol: SubstitutionFoodCandidate = {
      ...besanChilla,
      id: 'food-celery',
      name: 'Steamed Broccoli',
      caloriesPer100g: 35,
      proteinPer100g: 2.4,
      carbsPer100g: 7.2,
      fatPer100g: 0.4,
    };

    const result = MacroSubstitutionEngine.findSubstitutes({
      sourceFood: paneer,
      sourceGrams: 200,
      candidates: [paneer, tofu, lowCalHighVol],
      userProfile: {
        allergies: ['DAIRY'],
        dietaryPreferences: [],
        onboardingCompletedAt: new Date(),
      },
      goal: 'calories',
    });

    for (const sub of result.substitutes) {
      expect(sub.suggestedGrams % 5).toBe(0);
      expect(sub.suggestedGrams).toBeGreaterThanOrEqual(25);
      expect(sub.suggestedGrams).toBeLessThanOrEqual(500);
      expect(typeof sub.matchScore).toBe('number');
      expect(typeof sub.deltaCalories).toBe('number');
      expect(typeof sub.deltaProtein).toBe('number');
      expect(typeof sub.deltaCarbs).toBe('number');
      expect(typeof sub.deltaFat).toBe('number');
      expect(sub.servingSuggestion.length).toBeGreaterThan(0);
      expect(sub.reason.length).toBeGreaterThan(0);
    }

    const broccoliSub = result.substitutes.find((s) => s.foodItemId === 'food-celery');
    expect(broccoliSub?.suggestedGrams).toBe(500);
  });

  it('sets allergenProfileIncomplete and allergenWarning when onboarding incomplete, allergies empty, or candidate unverified', () => {
    const incompleteProfileRes = MacroSubstitutionEngine.findSubstitutes({
      sourceFood: paneer,
      candidates: [paneer, tofu],
      userProfile: {
        allergies: [],
        dietaryPreferences: [],
        onboardingCompletedAt: null,
      },
    });
    expect(incompleteProfileRes.allergenProfileIncomplete).toBe(true);
    expect(incompleteProfileRes.allergenWarning).toBeTruthy();

    const unverifiedCustom: SubstitutionFoodCandidate = {
      ...besanChilla,
      id: 'custom-unverified',
      isVerified: false,
    };
    const unverifiedRes = MacroSubstitutionEngine.findSubstitutes({
      sourceFood: paneer,
      candidates: [paneer, unverifiedCustom],
      userProfile: {
        allergies: ['PEANUTS'],
        dietaryPreferences: [],
        onboardingCompletedAt: new Date(),
      },
    });
    expect(unverifiedRes.allergenProfileIncomplete).toBe(true);
    expect(unverifiedRes.allergenWarning).toContain('unverified allergen metadata');
  });

  it('never strips PEANUTS or TREE_NUTS from compound names like Peanut Butter or Almond Milk when sanitizing dairy words', () => {
    const unmarkedPeanutButter: SubstitutionFoodCandidate = {
      ...besanChilla,
      id: 'custom-pb',
      name: 'Homemade Peanut Butter',
      aliases: [],
      allergens: [],
    };
    const unmarkedAlmondMilk: SubstitutionFoodCandidate = {
      ...besanChilla,
      id: 'custom-am',
      name: 'Unsweetened Almond Milk',
      aliases: [],
      allergens: [],
    };

    const peanutAllergyRes = MacroSubstitutionEngine.findSubstitutes({
      sourceFood: paneer,
      candidates: [paneer, unmarkedPeanutButter, unmarkedAlmondMilk, tofu],
      userProfile: {
        allergies: ['PEANUTS', 'TREE_NUTS'],
        dietaryPreferences: [],
        onboardingCompletedAt: new Date(),
      },
    });

    const ids = peanutAllergyRes.substitutes.map((s) => s.foodItemId);
    expect(ids).not.toContain('custom-pb');
    expect(ids).not.toContain('custom-am');
    expect(ids).toContain(tofu.id);
  });
});
