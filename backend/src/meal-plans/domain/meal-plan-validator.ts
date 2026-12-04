import { GroceryCategory, MealType } from '@prisma/client';
import {
  MacroSubstitutionEngine,
  SubstitutionFoodCandidate,
} from '../../foods/domain/macro-substitution';

export interface PlanIngredient {
  name: string;
  quantity: number;
  unit: string;
  category?: GroceryCategory | string;
}

export interface RawGeneratedSlot {
  slotType: MealType | string;
  title: string;
  cuisine?: string | null;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  prepMinutes?: number | null;
  estimatedCost?: number | null;
  allergens?: string[];
  dietaryTags?: string[];
  ingredients: PlanIngredient[];
  instructions?: string | null;
}

export const CANONICAL_MEAL_TYPE_ORDER: MealType[] = [
  MealType.BREAKFAST,
  MealType.PRE_WORKOUT,
  MealType.LUNCH,
  MealType.POST_WORKOUT,
  MealType.EVENING_SNACK,
  MealType.DINNER,
];

export function normalizeGroceryCategory(raw?: string | null): GroceryCategory {
  const token = (raw ?? '').trim().toUpperCase();
  if (token === GroceryCategory.PRODUCE || token.includes('VEG') || token.includes('FRUIT')) {
    return GroceryCategory.PRODUCE;
  }
  if (token === GroceryCategory.PROTEIN || token.includes('MEAT') || token.includes('EGG') || token.includes('FISH')) {
    return GroceryCategory.PROTEIN;
  }
  if (token === GroceryCategory.DAIRY_ALT || token.includes('DAIRY') || token.includes('MILK') || token.includes('PANEER') || token.includes('CURD')) {
    return GroceryCategory.DAIRY_ALT;
  }
  if (token === GroceryCategory.GRAINS_PULSES || token.includes('GRAIN') || token.includes('DAL') || token.includes('RICE') || token.includes('PULSE')) {
    return GroceryCategory.GRAINS_PULSES;
  }
  if (token === GroceryCategory.SPICES_OILS || token.includes('OIL') || token.includes('SPICE')) {
    return GroceryCategory.SPICES_OILS;
  }
  return GroceryCategory.OTHER;
}

export function isSlotSafeForUser(
  slot: RawGeneratedSlot,
  excludedAllergens: string[],
  dietaryPreferences: string[],
  maxCookingMinutes: number,
): boolean {
  if (
    slot.prepMinutes !== undefined &&
    slot.prepMinutes !== null &&
    slot.prepMinutes > maxCookingMinutes
  ) {
    return false;
  }

  const ingredientText = Array.isArray(slot.ingredients)
    ? slot.ingredients.map((i) => i.name).join(' ')
    : '';

  const candidate: SubstitutionFoodCandidate = {
    id: 'slot-check',
    name: slot.title,
    aliases: ingredientText ? [ingredientText] : [],
    cuisine: slot.cuisine || 'PAN_INDIAN',
    category: 'MEAL',
    caloriesPer100g: Math.max(1, slot.calories),
    proteinPer100g: Math.max(0, slot.proteinG),
    carbsPer100g: Math.max(0, slot.carbsG),
    fatPer100g: Math.max(0, slot.fatG),
    fiberPer100g: null,
    allergens: slot.allergens ?? [],
    dietaryTags: slot.dietaryTags ?? [],
    commonServings: [],
    isVerified: true,
  };

  if (MacroSubstitutionEngine.conflictsWithAllergies(candidate, excludedAllergens)) {
    return false;
  }

  if (
    dietaryPreferences.length > 0 &&
    MacroSubstitutionEngine.conflictsWithDietaryPreferences(candidate, dietaryPreferences)
  ) {
    return false;
  }

  return true;
}

export function buildSafeFallbackSlotFromCatalog(
  catalogItems: SubstitutionFoodCandidate[],
  slotType: MealType,
  targetCalories: number,
  cuisinePreference: string,
  excludedAllergens: string[],
  dietaryPreferences: string[],
  rotationOffset = 0,
): RawGeneratedSlot | null {
  const safeItems = catalogItems.filter(
    (item) =>
      item.caloriesPer100g > 15 &&
      !MacroSubstitutionEngine.conflictsWithAllergies(item, excludedAllergens) &&
      !MacroSubstitutionEngine.conflictsWithDietaryPreferences(item, dietaryPreferences),
  );

  if (safeItems.length === 0) {
    return null;
  }

  // Prefer matching cuisine, otherwise use any safe verified item
  const cuisinePreferred = safeItems.filter(
    (item) => item.cuisine.toUpperCase() === cuisinePreference.toUpperCase(),
  );
  const pool = cuisinePreferred.length > 0 ? cuisinePreferred : safeItems;
  const chosen = pool[rotationOffset % pool.length];

  const grams = Math.min(450, Math.max(60, Math.round((targetCalories / chosen.caloriesPer100g) * 100)));
  const factor = grams / 100;

  return {
    slotType,
    title: chosen.name,
    cuisine: String(chosen.cuisine),
    calories: Math.round(chosen.caloriesPer100g * factor),
    proteinG: Math.round(chosen.proteinPer100g * factor * 10) / 10,
    carbsG: Math.round(chosen.carbsPer100g * factor * 10) / 10,
    fatG: Math.round(chosen.fatPer100g * factor * 10) / 10,
    prepMinutes: 20,
    allergens: chosen.allergens,
    dietaryTags: chosen.dietaryTags,
    ingredients: [
      {
        name: chosen.name,
        quantity: grams,
        unit: 'g',
        category: normalizeGroceryCategory(chosen.category),
      },
    ],
    instructions: `Prepared using ${grams}g ${chosen.name} scaled cleanly to match slot macros.`,
  };
}

export interface ConsolidatedGrocery {
  name: string;
  category: GroceryCategory;
  quantity: number;
  unit: string;
}

export function consolidateGroceries(
  slots: Array<{ ingredients: PlanIngredient[] }>,
): ConsolidatedGrocery[] {
  const grouped = new Map<string, ConsolidatedGrocery>();

  for (const slot of slots) {
    if (!Array.isArray(slot.ingredients)) continue;
    for (const ing of slot.ingredients) {
      const cleanName = String(ing.name || '').trim();
      const unit = String(ing.unit || 'g').trim().toLowerCase() || 'g';
      const qty = Number(ing.quantity);
      if (!cleanName || !Number.isFinite(qty) || qty <= 0) continue;

      const key = `${cleanName.toLowerCase()}::${unit}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.quantity = Math.round((existing.quantity + qty) * 10) / 10;
      } else {
        grouped.set(key, {
          name: cleanName,
          category: normalizeGroceryCategory(
            typeof ing.category === 'string' ? ing.category : undefined,
          ),
          quantity: Math.round(qty * 10) / 10,
          unit,
        });
      }
    }
  }

  return Array.from(grouped.values()).sort((a, b) =>
    a.category === b.category
      ? a.name.localeCompare(b.name)
      : a.category.localeCompare(b.category),
  );
}
