export enum FoodCuisine {
  SOUTH_INDIAN = 'SOUTH_INDIAN',
  NORTH_INDIAN = 'NORTH_INDIAN',
  PAN_INDIAN = 'PAN_INDIAN',
  GLOBAL = 'GLOBAL',
}

export enum DietaryTag {
  VEGETARIAN = 'VEGETARIAN',
  VEGAN = 'VEGAN',
  EGGETARIAN = 'EGGETARIAN',
  NON_VEG = 'NON_VEG',
  GLUTEN_FREE = 'GLUTEN_FREE',
  DAIRY_FREE = 'DAIRY_FREE',
  HIGH_PROTEIN = 'HIGH_PROTEIN',
}

export enum MealType {
  BREAKFAST = 'BREAKFAST',
  LUNCH = 'LUNCH',
  EVENING_SNACK = 'EVENING_SNACK',
  DINNER = 'DINNER',
  PRE_WORKOUT = 'PRE_WORKOUT',
  POST_WORKOUT = 'POST_WORKOUT',
}

export const CANONICAL_ALLERGENS = [
  'DAIRY',
  'PEANUTS',
  'TREE_NUTS',
  'GLUTEN',
  'SOY',
  'EGGS',
  'SHELLFISH',
  'FISH',
] as const;

export type CanonicalAllergen = (typeof CANONICAL_ALLERGENS)[number];

export interface CommonServing {
  label: string;
  unit?: string;
  grams: number;
  isDefault?: boolean;
}

export interface FoodCatalogSeedItem {
  seedKey: string;
  name: string;
  aliases: string[];
  cuisine: FoodCuisine;
  category: string;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g: number | null;
  sugarPer100g: number | null;
  sodiumMgPer100g: number | null;
  allergens: CanonicalAllergen[];
  dietaryTags: DietaryTag[];
  commonServings: CommonServing[];
  isVerified: true;
}
