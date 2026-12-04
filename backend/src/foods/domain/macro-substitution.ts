import { CommonServing, DietaryTag, FoodCuisine } from './food.types';

export type SubstitutionGoal = 'balanced' | 'protein' | 'calories';

export interface SubstitutionFoodCandidate {
  id: string;
  name: string;
  aliases: string[];
  cuisine: FoodCuisine | string;
  category: string;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g: number | null;
  allergens: string[];
  dietaryTags: string[];
  commonServings: CommonServing[];
  isVerified: boolean;
}

export interface SubstitutionUserProfile {
  allergies?: string[] | null;
  dietaryPreferences?: string[] | null;
  regionalCuisine?: string | null;
  onboardingCompletedAt?: Date | string | null;
}

export interface SubstitutionRequest {
  sourceFood: SubstitutionFoodCandidate;
  sourceGrams?: number;
  candidates: SubstitutionFoodCandidate[];
  userProfile: SubstitutionUserProfile | null;
  goal?: SubstitutionGoal;
  limit?: number;
  extraExcludeAllergens?: string[];
  extraDietaryPreferences?: string[];
}

export interface SubstitutionMatch {
  foodItemId: string;
  name: string;
  aliases: string[];
  cuisine: string;
  category: string;
  allergens: string[];
  dietaryTags: string[];
  isVerified: boolean;
  suggestedGrams: number;
  servingSuggestion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  deltaCalories: number;
  deltaProtein: number;
  deltaCarbs: number;
  deltaFat: number;
  matchScore: number;
  reason: string;
}

export interface SubstitutionResult {
  substitutes: SubstitutionMatch[];
  allergenProfileIncomplete: boolean;
  allergenWarning: string | null;
  appliedFilters: {
    excludedAllergens: string[];
    dietaryPreferences: string[];
    regionalCuisine: string | null;
  };
}

const ALLERGY_SYNONYM_MAP: Record<string, string[]> = {
  DAIRY: [
    'dairy',
    'milk',
    'paneer',
    'curd',
    'dahi',
    'yogurt',
    'yoghurt',
    'ghee',
    'butter',
    'cheese',
    'whey',
    'casein',
    'cream',
    'malai',
    'lassi',
    'chaas',
    'buttermilk',
    'makhani',
    'khoa',
    'mawa',
  ],
  PEANUTS: ['peanut', 'peanuts', 'groundnut', 'groundnuts', 'moongphali', 'singdana'],
  TREE_NUTS: [
    'tree_nut',
    'tree_nuts',
    'almond',
    'almonds',
    'badam',
    'cashew',
    'cashews',
    'kaju',
    'walnut',
    'walnuts',
    'akhrot',
    'pistachio',
    'pistachios',
    'pista',
    'hazelnut',
    'pecan',
    'macadamia',
  ],
  GLUTEN: [
    'gluten',
    'wheat',
    'atta',
    'maida',
    'roti',
    'chapati',
    'phulka',
    'paratha',
    'naan',
    'semolina',
    'rava',
    'suji',
    'sooji',
    'barley',
    'rye',
    'bread',
    'pasta',
    'seitan',
    'dalia',
  ],
  SOY: ['soy', 'soya', 'soybean', 'nutrela', 'tofu', 'edamame', 'tempeh', 'miso'],
  EGGS: ['egg', 'eggs', 'anda', 'omelette', 'albumin'],
  FISH: ['fish', 'salmon', 'tuna', 'rohu', 'katla', 'pomfret', 'mackerel', 'sardine', 'cod', 'machli', 'meen'],
  SHELLFISH: ['shellfish', 'shrimp', 'prawn', 'prawns', 'jhinga', 'crab', 'lobster', 'clam', 'mussel', 'oyster'],
  SESAME: ['sesame', 'til', 'tahini', 'gingelly'],
  MUSTARD: ['mustard', 'sarson', 'rai', 'kasundi'],
};

const NON_VEGAN_KEYWORDS = [
  'chicken',
  'murgh',
  'fish',
  'salmon',
  'tuna',
  'prawn',
  'shrimp',
  'crab',
  'lobster',
  'egg',
  'anda',
  'omelette',
  'paneer',
  'curd',
  'dahi',
  'milk',
  'ghee',
  'butter',
  'cheese',
  'whey',
  'casein',
  'cream',
  'malai',
  'khoya',
  'mawa',
  'honey',
  'yogurt',
  'lassi',
  'chaas',
  'meat',
  'mutton',
  'beef',
  'pork',
  'turkey',
  'bacon',
  'ham',
  'lamb',
];

const NON_VEG_KEYWORDS = [
  'chicken',
  'murgh',
  'fish',
  'salmon',
  'tuna',
  'prawn',
  'shrimp',
  'crab',
  'lobster',
  'meat',
  'mutton',
  'beef',
  'pork',
  'turkey',
  'bacon',
  'ham',
  'lamb',
  'egg',
  'anda',
  'omelette',
];

const MEAT_SEAFOOD_KEYWORDS = [
  'chicken',
  'murgh',
  'fish',
  'salmon',
  'tuna',
  'prawn',
  'shrimp',
  'crab',
  'lobster',
  'meat',
  'mutton',
  'beef',
  'pork',
  'turkey',
  'bacon',
  'ham',
  'lamb',
];

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function normalizeToken(value: string): string {
  return value.trim().toLowerCase();
}

function expandAllergyTokens(rawAllergy: string): string[] {
  const normalized = normalizeToken(rawAllergy);
  if (!normalized) return [];

  const tokens = new Set<string>([normalized]);
  const upperKey = normalized.toUpperCase().replace(/[\s-]+/g, '_');

  if (ALLERGY_SYNONYM_MAP[upperKey]) {
    for (const syn of ALLERGY_SYNONYM_MAP[upperKey]) {
      tokens.add(syn);
    }
  }

  // Stem plural trailing 'es' / 's' and map singular stems to canonical synonym groups
  for (const part of normalized.split(/[\s,_-]+/)) {
    if (!part) continue;
    tokens.add(part);
    if (part.length > 4 && part.endsWith('es')) {
      tokens.add(part.slice(0, -2));
    } else if (part.length > 3 && part.endsWith('s')) {
      tokens.add(part.slice(0, -1));
    }
  }

  for (const [groupKey, synonyms] of Object.entries(ALLERGY_SYNONYM_MAP)) {
    const groupLower = groupKey.toLowerCase();
    if (
      synonyms.some((syn) => tokens.has(syn) || normalized.includes(syn)) ||
      normalized.includes(groupLower)
    ) {
      tokens.add(groupLower);
      for (const syn of synonyms) {
        tokens.add(syn);
      }
    }
  }

  return Array.from(tokens);
}

function sanitizePlantCompounds(text: string): string {
  return text
    .replace(/\b(soy|soya|almond|oat|coconut)\s*milk\b/gi, '$1')
    .replace(/\b(peanut|almond)\s*butter\b/gi, '$1')
    .replace(/\bsoy\s*paneer\b/gi, 'soy')
    .replace(/\bbean\s*curd\b/gi, 'bean');
}

function buildSearchableText(food: SubstitutionFoodCandidate): string {
  const sanitizedTitleText = sanitizePlantCompounds(
    [food.name, ...food.aliases].join(' '),
  );
  return `${sanitizedTitleText} ${food.allergens.join(' ')}`.toLowerCase();
}

export class MacroSubstitutionEngine {
  static conflictsWithAllergies(
    food: SubstitutionFoodCandidate,
    allergies: string[],
  ): boolean {
    if (!allergies.length) {
      return false;
    }

    const foodAllergensLower = food.allergens.map((a) => normalizeToken(a));
    const searchableText = buildSearchableText(food);

    for (const allergy of allergies) {
      const expandedTokens = expandAllergyTokens(allergy);
      for (const token of expandedTokens) {
        if (
          foodAllergensLower.some(
            (fa) => fa === token || fa.includes(token) || token.includes(fa),
          )
        ) {
          return true;
        }
        if (searchableText.includes(token)) {
          return true;
        }
      }
    }

    return false;
  }

  static conflictsWithDietaryPreferences(
    food: SubstitutionFoodCandidate,
    dietaryPreferences: string[],
  ): boolean {
    if (!dietaryPreferences.length) {
      return false;
    }

    const tags = new Set(food.dietaryTags.map((t) => t.trim().toUpperCase()));
    const allergens = new Set(food.allergens.map((a) => a.trim().toUpperCase()));
    const text = buildSearchableText(food);

    for (const rawPref of dietaryPreferences) {
      const pref = rawPref.trim().toUpperCase();
      if (!pref || pref === 'NO_RESTRICTION') {
        continue;
      }

      if (pref === DietaryTag.VEGAN) {
        const isExplicitNonVegan =
          tags.has(DietaryTag.NON_VEG) ||
          tags.has(DietaryTag.EGGETARIAN) ||
          allergens.has('DAIRY') ||
          allergens.has('EGGS') ||
          allergens.has('FISH') ||
          allergens.has('SHELLFISH') ||
          NON_VEGAN_KEYWORDS.some((kw) => text.includes(kw));
        if (isExplicitNonVegan || (tags.size > 0 && !tags.has(DietaryTag.VEGAN))) {
          return true;
        }
      } else if (pref === DietaryTag.VEGETARIAN) {
        const isNonVeg =
          tags.has(DietaryTag.NON_VEG) ||
          tags.has(DietaryTag.EGGETARIAN) ||
          allergens.has('EGGS') ||
          allergens.has('FISH') ||
          allergens.has('SHELLFISH') ||
          NON_VEG_KEYWORDS.some((kw) => text.includes(kw));
        if (isNonVeg) {
          return true;
        }
      } else if (pref === DietaryTag.EGGETARIAN) {
        const isMeatOrSeafood =
          tags.has(DietaryTag.NON_VEG) ||
          allergens.has('FISH') ||
          allergens.has('SHELLFISH') ||
          MEAT_SEAFOOD_KEYWORDS.some((kw) => text.includes(kw));
        if (isMeatOrSeafood) {
          return true;
        }
      } else if (pref === DietaryTag.DAIRY_FREE) {
        const hasDairy =
          allergens.has('DAIRY') ||
          ALLERGY_SYNONYM_MAP.DAIRY.some((kw) => text.includes(kw));
        if (hasDairy || (tags.size > 0 && !tags.has(DietaryTag.DAIRY_FREE))) {
          return true;
        }
      } else if (pref === DietaryTag.GLUTEN_FREE) {
        const hasGluten =
          allergens.has('GLUTEN') ||
          ALLERGY_SYNONYM_MAP.GLUTEN.some((kw) => text.includes(kw));
        if (hasGluten || (tags.size > 0 && !tags.has(DietaryTag.GLUTEN_FREE))) {
          return true;
        }
      } else if (pref === 'PESCATARIAN') {
        const hasLandMeat =
          ['chicken', 'murgh', 'meat', 'mutton', 'beef', 'pork', 'turkey'].some((kw) =>
            text.includes(kw),
          );
        if (hasLandMeat) {
          return true;
        }
      } else if (pref === 'JAIN') {
        const hasJainRestricted =
          tags.has(DietaryTag.NON_VEG) ||
          tags.has(DietaryTag.EGGETARIAN) ||
          ['egg', 'potato', 'aloo', 'onion', 'kanda', 'garlic', 'lehsun'].some((kw) =>
            text.includes(kw),
          );
        if (hasJainRestricted) {
          return true;
        }
      }
    }

    return false;
  }

  static findSubstitutes(request: SubstitutionRequest): SubstitutionResult {
    const sourceGrams = Math.max(1, request.sourceGrams ?? 100);
    const goal: SubstitutionGoal = request.goal ?? 'balanced';
    const limit = Math.min(15, Math.max(1, request.limit ?? 5));

    // Server DB profile allergies/dietary prefs cannot be removed by client params
    const profileAllergies = (request.userProfile?.allergies ?? [])
      .map((a) => a.trim())
      .filter(Boolean);
    const extraAllergies = (request.extraExcludeAllergens ?? [])
      .map((a) => a.trim())
      .filter(Boolean);
    const excludedAllergens = Array.from(
      new Set([...profileAllergies, ...extraAllergies]),
    );

    const profileDietary = (request.userProfile?.dietaryPreferences ?? [])
      .map((d) => d.trim())
      .filter(Boolean);
    const extraDietary = (request.extraDietaryPreferences ?? [])
      .map((d) => d.trim())
      .filter(Boolean);
    const dietaryPreferences = Array.from(
      new Set([...profileDietary, ...extraDietary]),
    );

    const regionalCuisine = request.userProfile?.regionalCuisine ?? null;

    const sourceCalories = (request.sourceFood.caloriesPer100g * sourceGrams) / 100;
    const sourceProtein = (request.sourceFood.proteinPer100g * sourceGrams) / 100;
    const sourceCarbs = (request.sourceFood.carbsPer100g * sourceGrams) / 100;
    const sourceFat = (request.sourceFood.fatPer100g * sourceGrams) / 100;

    const eligible = request.candidates.filter((candidate) => {
      if (candidate.id === request.sourceFood.id) {
        return false;
      }
      if (this.conflictsWithAllergies(candidate, excludedAllergens)) {
        return false;
      }
      if (this.conflictsWithDietaryPreferences(candidate, dietaryPreferences)) {
        return false;
      }
      return true;
    });

    const scored: SubstitutionMatch[] = eligible.map((candidate) => {
      const suggestedGrams = this.computeSuggestedGrams(
        candidate,
        sourceGrams,
        sourceCalories,
        sourceProtein,
        goal,
      );

      const factor = suggestedGrams / 100;
      const calories = round1(candidate.caloriesPer100g * factor);
      const protein = round1(candidate.proteinPer100g * factor);
      const carbs = round1(candidate.carbsPer100g * factor);
      const fat = round1(candidate.fatPer100g * factor);
      const fiber =
        candidate.fiberPer100g !== null
          ? round1(candidate.fiberPer100g * factor)
          : null;

      const deltaCalories = round1(calories - sourceCalories);
      const deltaProtein = round1(protein - sourceProtein);
      const deltaCarbs = round1(carbs - sourceCarbs);
      const deltaFat = round1(fat - sourceFat);

      const matchScore = this.computeMatchScore({
        candidate,
        sourceFood: request.sourceFood,
        sourceCalories,
        sourceProtein,
        sourceCarbs,
        sourceFat,
        deltaCalories,
        deltaProtein,
        deltaCarbs,
        deltaFat,
        goal,
        regionalCuisine,
      });

      const servingSuggestion = this.formatServingSuggestion(
        suggestedGrams,
        candidate.commonServings,
      );

      const reason = this.buildReason({
        goal,
        deltaCalories,
        deltaProtein,
        candidate,
        regionalCuisine,
      });

      return {
        foodItemId: candidate.id,
        name: candidate.name,
        aliases: candidate.aliases,
        cuisine: candidate.cuisine,
        category: candidate.category,
        allergens: candidate.allergens,
        dietaryTags: candidate.dietaryTags,
        isVerified: candidate.isVerified,
        suggestedGrams,
        servingSuggestion,
        calories,
        protein,
        carbs,
        fat,
        fiber,
        deltaCalories,
        deltaProtein,
        deltaCarbs,
        deltaFat,
        matchScore,
        reason,
      };
    });

    scored.sort((a, b) => {
      if (b.matchScore !== a.matchScore) {
        return b.matchScore - a.matchScore;
      }
      const absCalDiff = Math.abs(a.deltaCalories) - Math.abs(b.deltaCalories);
      if (absCalDiff !== 0) {
        return absCalDiff;
      }
      return a.name.localeCompare(b.name);
    });

    const substitutes = scored.slice(0, limit);

    const missingOnboardingOrAllergies =
      !request.userProfile ||
      !request.userProfile.onboardingCompletedAt ||
      profileAllergies.length === 0;
    const hasUnverifiedCandidate = substitutes.some((s) => !s.isVerified);

    const allergenProfileIncomplete =
      missingOnboardingOrAllergies || hasUnverifiedCandidate;

    const warnings: string[] = [];
    if (missingOnboardingOrAllergies) {
      warnings.push(
        'Your allergy profile is incomplete or has no declared allergies; verify ingredients manually before consuming.',
      );
    }
    if (hasUnverifiedCandidate) {
      warnings.push(
        'One or more suggested custom foods have unverified allergen metadata.',
      );
    }

    return {
      substitutes,
      allergenProfileIncomplete,
      allergenWarning: warnings.length > 0 ? warnings.join(' ') : null,
      appliedFilters: {
        excludedAllergens,
        dietaryPreferences,
        regionalCuisine,
      },
    };
  }

  private static computeSuggestedGrams(
    candidate: SubstitutionFoodCandidate,
    sourceGrams: number,
    sourceCalories: number,
    sourceProtein: number,
    goal: SubstitutionGoal,
  ): number {
    let rawGrams = sourceGrams;

    if (goal === 'protein' && sourceProtein > 0 && candidate.proteinPer100g > 0) {
      rawGrams = (sourceProtein / candidate.proteinPer100g) * 100;
    } else if (
      goal === 'calories' &&
      sourceCalories > 0 &&
      candidate.caloriesPer100g > 0
    ) {
      rawGrams = (sourceCalories / candidate.caloriesPer100g) * 100;
    } else if (sourceCalories > 0 && candidate.caloriesPer100g > 0) {
      const calGrams = (sourceCalories / candidate.caloriesPer100g) * 100;
      if (sourceProtein >= 5 && candidate.proteinPer100g > 0) {
        const proGrams = (sourceProtein / candidate.proteinPer100g) * 100;
        rawGrams = 0.6 * calGrams + 0.4 * proGrams;
      } else {
        rawGrams = calGrams;
      }
    }

    const roundedTo5 = Math.round(rawGrams / 5) * 5;
    return Math.min(500, Math.max(25, roundedTo5));
  }

  private static computeMatchScore(params: {
    candidate: SubstitutionFoodCandidate;
    sourceFood: SubstitutionFoodCandidate;
    sourceCalories: number;
    sourceProtein: number;
    sourceCarbs: number;
    sourceFat: number;
    deltaCalories: number;
    deltaProtein: number;
    deltaCarbs: number;
    deltaFat: number;
    goal: SubstitutionGoal;
    regionalCuisine: string | null;
  }): number {
    const calErr =
      Math.abs(params.deltaCalories) / Math.max(params.sourceCalories, 100);
    const proErr =
      Math.abs(params.deltaProtein) / Math.max(params.sourceProtein, 10);
    const carbErr =
      Math.abs(params.deltaCarbs) / Math.max(params.sourceCarbs, 15);
    const fatErr = Math.abs(params.deltaFat) / Math.max(params.sourceFat, 5);

    let weightedErr: number;
    if (params.goal === 'protein') {
      weightedErr = 0.55 * proErr + 0.25 * calErr + 0.1 * carbErr + 0.1 * fatErr;
    } else if (params.goal === 'calories') {
      weightedErr = 0.6 * calErr + 0.2 * proErr + 0.1 * carbErr + 0.1 * fatErr;
    } else {
      weightedErr = 0.35 * calErr + 0.35 * proErr + 0.15 * carbErr + 0.15 * fatErr;
    }

    let bonus = 0;
    if (params.candidate.category === params.sourceFood.category) {
      bonus += 5;
    }
    if (params.regionalCuisine && params.candidate.cuisine === params.regionalCuisine) {
      bonus += 3;
    } else if (params.candidate.cuisine === params.sourceFood.cuisine) {
      bonus += 2;
    }

    return Math.min(100, Math.max(0, Math.round(100 - weightedErr * 55 + bonus)));
  }

  private static formatServingSuggestion(
    suggestedGrams: number,
    commonServings: CommonServing[],
  ): string {
    if (!Array.isArray(commonServings) || commonServings.length === 0) {
      return `${suggestedGrams}g`;
    }

    const household = commonServings.filter(
      (s) => s.grams > 0 && s.unit !== 'g' && s.unit !== 'ml',
    );
    const pool = household.length > 0 ? household : commonServings.filter((s) => s.grams > 0);
    if (pool.length === 0) {
      return `${suggestedGrams}g`;
    }

    const preferred = pool.find((s) => s.isDefault) ?? pool[0];
    const ratio = suggestedGrams / preferred.grams;
    const roundedQuarter = Math.round(ratio * 4) / 4;
    if (roundedQuarter > 0 && roundedQuarter <= 10) {
      return `${suggestedGrams}g (~${roundedQuarter} × ${preferred.label})`;
    }
    return `${suggestedGrams}g`;
  }

  private static buildReason(params: {
    goal: SubstitutionGoal;
    deltaCalories: number;
    deltaProtein: number;
    candidate: SubstitutionFoodCandidate;
    regionalCuisine: string | null;
  }): string {
    const calSign = params.deltaCalories >= 0 ? '+' : '';
    const proSign = params.deltaProtein >= 0 ? '+' : '';
    const goalLabel =
      params.goal === 'protein'
        ? 'Protein-matched swap'
        : params.goal === 'calories'
          ? 'Calorie-matched swap'
          : 'Balanced macro swap';
    const cuisineNote =
      params.regionalCuisine && params.candidate.cuisine === params.regionalCuisine
        ? ` (${params.regionalCuisine} match)`
        : '';

    return `${goalLabel}: ${calSign}${params.deltaCalories} kcal, ${proSign}${params.deltaProtein}g protein${cuisineNote}`;
  }
}
