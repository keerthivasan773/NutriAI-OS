import type {
  FoodCatalogItem,
  FoodCuisine,
  MealType,
} from '@/lib/contracts/api';
import { formatLocalDateYYYYMMDD } from '@/lib/utils';

export const CANONICAL_MEAL_SLOTS: readonly MealType[] = [
  'BREAKFAST',
  'PRE_WORKOUT',
  'LUNCH',
  'EVENING_SNACK',
  'POST_WORKOUT',
  'DINNER',
] as const;

export function roundMacro(value: number, decimals = 1): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export interface ScaledMacros {
  totalGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
}

export type MacroCatalogSource = Pick<
  FoodCatalogItem,
  | 'caloriesPer100g'
  | 'proteinPer100g'
  | 'carbsPer100g'
  | 'fatPer100g'
  | 'fiberPer100g'
  | 'sugarPer100g'
  | 'sodiumMgPer100g'
>;

export function scaleCatalogFoodMacros(
  food: MacroCatalogSource,
  servingGrams: number,
  quantity: number,
): ScaledMacros {
  const safeGrams = Number.isFinite(servingGrams) && servingGrams > 0 ? servingGrams : 0;
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  const totalGrams = roundMacro(safeGrams * safeQty, 1);
  const factor = totalGrams / 100;

  return {
    totalGrams,
    calories: Math.round(food.caloriesPer100g * factor),
    protein: roundMacro(food.proteinPer100g * factor, 1),
    carbs: roundMacro(food.carbsPer100g * factor, 1),
    fat: roundMacro(food.fatPer100g * factor, 1),
    fiber:
      food.fiberPer100g !== null && food.fiberPer100g !== undefined
        ? roundMacro(food.fiberPer100g * factor, 1)
        : null,
    sugar:
      food.sugarPer100g !== null && food.sugarPer100g !== undefined
        ? roundMacro(food.sugarPer100g * factor, 1)
        : null,
    sodium:
      food.sodiumMgPer100g !== null && food.sodiumMgPer100g !== undefined
        ? Math.round(food.sodiumMgPer100g * factor)
        : null,
  };
}

export interface MealSubtotalInputItem {
  calories: number;
  protein: number;
  carbs?: number;
  carbohydrates?: number;
  fat: number;
  fiber?: number | null;
  sugar?: number | null;
  sodium?: number | null;
}

export interface MealSubtotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
}

export function calculateMealSubtotals(items: MealSubtotalInputItem[]): MealSubtotals {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fiberSum = 0;
  let hasFiber = false;
  let sugarSum = 0;
  let hasSugar = false;
  let sodiumSum = 0;
  let hasSodium = false;

  for (const item of items) {
    calories += Number.isFinite(item.calories) ? item.calories : 0;
    protein += Number.isFinite(item.protein) ? item.protein : 0;
    const itemCarbs = item.carbs ?? item.carbohydrates ?? 0;
    carbs += Number.isFinite(itemCarbs) ? itemCarbs : 0;
    fat += Number.isFinite(item.fat) ? item.fat : 0;

    if (item.fiber !== null && item.fiber !== undefined && Number.isFinite(item.fiber)) {
      fiberSum += item.fiber;
      hasFiber = true;
    }
    if (item.sugar !== null && item.sugar !== undefined && Number.isFinite(item.sugar)) {
      sugarSum += item.sugar;
      hasSugar = true;
    }
    if (item.sodium !== null && item.sodium !== undefined && Number.isFinite(item.sodium)) {
      sodiumSum += item.sodium;
      hasSodium = true;
    }
  }

  return {
    calories: Math.round(calories),
    protein: roundMacro(protein, 1),
    carbs: roundMacro(carbs, 1),
    fat: roundMacro(fat, 1),
    fiber: hasFiber ? roundMacro(fiberSum, 1) : null,
    sugar: hasSugar ? roundMacro(sugarSum, 1) : null,
    sodium: hasSodium ? Math.round(sodiumSum) : null,
  };
}

export interface RecipeMacroIngredient {
  grams: number;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g?: number | null;
}

export interface RecipePerServingResult {
  caloriesPerServing: number;
  proteinPerServing: number;
  carbsPerServing: number;
  fatPerServing: number;
  fiberPerServing: number | null;
}

export function calculateRecipePerServing(
  ingredients: RecipeMacroIngredient[],
  servings: number,
): RecipePerServingResult {
  if (!Number.isFinite(servings) || servings <= 0 || ingredients.length === 0) {
    return {
      caloriesPerServing: 0,
      proteinPerServing: 0,
      carbsPerServing: 0,
      fatPerServing: 0,
      fiberPerServing: null,
    };
  }

  let totalCalories = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;
  let totalFiber = 0;
  let allIngredientsHaveFiber = ingredients.length > 0;

  for (const ing of ingredients) {
    const factor = (Number.isFinite(ing.grams) && ing.grams > 0 ? ing.grams : 0) / 100;
    totalCalories += ing.caloriesPer100g * factor;
    totalProtein += ing.proteinPer100g * factor;
    totalCarbs += ing.carbsPer100g * factor;
    totalFat += ing.fatPer100g * factor;
    if (
      ing.fiberPer100g !== null &&
      ing.fiberPer100g !== undefined &&
      Number.isFinite(ing.fiberPer100g)
    ) {
      totalFiber += ing.fiberPer100g * factor;
    } else {
      allIngredientsHaveFiber = false;
    }
  }

  return {
    caloriesPerServing: Math.round(totalCalories / servings),
    proteinPerServing: roundMacro(totalProtein / servings, 1),
    carbsPerServing: roundMacro(totalCarbs / servings, 1),
    fatPerServing: roundMacro(totalFat / servings, 1),
    fiberPerServing: allIngredientsHaveFiber
      ? roundMacro(totalFiber / servings, 1)
      : null,
  };
}

export interface MacroSplitPct {
  protein: number;
  carbs: number;
  fat: number;
}

export function calculateMacroSplitPct(macros: {
  protein: number;
  carbs: number;
  fat: number;
}): MacroSplitPct {
  const pKcal = Math.max(0, Number.isFinite(macros.protein) ? macros.protein * 4 : 0);
  const cKcal = Math.max(0, Number.isFinite(macros.carbs) ? macros.carbs * 4 : 0);
  const fKcal = Math.max(0, Number.isFinite(macros.fat) ? macros.fat * 9 : 0);
  const totalKcal = pKcal + cKcal + fKcal;

  if (totalKcal <= 0) {
    return { protein: 0, carbs: 0, fat: 0 };
  }

  const pRaw = (pKcal / totalKcal) * 100;
  const cRaw = (cKcal / totalKcal) * 100;
  const fRaw = (fKcal / totalKcal) * 100;

  let protein = Math.round(pRaw);
  let carbs = Math.round(cRaw);
  let fat = Math.round(fRaw);

  const diff = 100 - (protein + carbs + fat);
  if (diff !== 0) {
    if (pRaw >= cRaw && pRaw >= fRaw) {
      protein += diff;
    } else if (cRaw >= fRaw) {
      carbs += diff;
    } else {
      fat += diff;
    }
  }

  return { protein, carbs, fat };
}

/**
 * Builds an ISO-8601 UTC timestamp pinned to the requested local YYYY-MM-DD
 * calendar day so backend UTC-day queries (`setUTCHours(0,0,0,0)`) never shift
 * early-morning or late-night entries into an adjacent day.
 */
export function buildLocalDateTimestamp(
  dateYYYYMMDD: string,
  referenceNow: Date = new Date(),
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYYYYMMDD)) {
    return referenceNow.toISOString();
  }
  const hh = String(referenceNow.getHours()).padStart(2, '0');
  const mm = String(referenceNow.getMinutes()).padStart(2, '0');
  const ss = String(referenceNow.getSeconds()).padStart(2, '0');
  return `${dateYYYYMMDD}T${hh}:${mm}:${ss}.000Z`;
}

export function shiftLocalDateYYYYMMDD(
  dateYYYYMMDD: string,
  deltaDays: number,
): string {
  const parts = dateYYYYMMDD.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return formatLocalDateYYYYMMDD();
  }
  const [year, month, day] = parts;
  const next = new Date(year, month - 1, day + deltaDays);
  return formatLocalDateYYYYMMDD(next);
}

export function formatNullableNutrient(
  value: number | null | undefined,
  unit = 'g',
  decimals = 1,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '--';
  }
  const formatted =
    decimals === 0 ? String(Math.round(value)) : String(roundMacro(value, decimals));
  return unit ? `${formatted}${unit}` : formatted;
}

export function formatMealTypeLabel(mealType: string): string {
  const map: Record<string, string> = {
    BREAKFAST: 'Breakfast',
    PRE_WORKOUT: 'Pre-Workout',
    LUNCH: 'Lunch',
    EVENING_SNACK: 'Evening Snack',
    POST_WORKOUT: 'Post-Workout',
    DINNER: 'Dinner',
  };
  return map[mealType] ?? mealType;
}

export function formatCuisineLabel(cuisine: FoodCuisine): string {
  const map: Record<FoodCuisine, string> = {
    SOUTH_INDIAN: 'South Indian',
    NORTH_INDIAN: 'North Indian',
    PAN_INDIAN: 'Pan-Indian',
    GLOBAL: 'Global',
  };
  return map[cuisine];
}

export function formatDietaryTagLabel(tag: string): string {
  return tag
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
}
