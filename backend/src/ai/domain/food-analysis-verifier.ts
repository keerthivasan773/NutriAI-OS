export interface FoodCatalogCandidate {
  id: string;
  name: string;
  aliases: string[];
  allergens: string[];
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
}

export interface RawDetectedFoodInput {
  name?: unknown;
  estimatedQuantity?: unknown;
  unit?: unknown;
  calories?: unknown;
  protein?: unknown;
  carbs?: unknown;
  fat?: unknown;
  confidence?: unknown;
}

export interface VerifiedDetectedFood {
  name: string;
  estimatedQuantity: number;
  unit: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  confidence: number;
  catalogItemId: string | null;
  catalogMatched: boolean;
  atwaterExpectedKcal: number;
  atwaterConsistent: boolean;
}

export interface VerifiedMealAnalysisResult {
  foods: VerifiedDetectedFood[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  confidence: number;
  allergenWarnings: string[];
  verificationWarnings: string[];
  atwaterVerified: boolean;
  catalogMatchedCount: number;
}

export function sanitizeMealHint(rawHint?: string | null): string | undefined {
  if (typeof rawHint !== 'string') return undefined;
  const cleaned = rawHint
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
  return cleaned.length > 0 ? cleaned : undefined;
}

function clamp(raw: unknown, min: number, max: number, fallback: number, decimals = 1): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  const factor = Math.pow(10, decimals);
  return Math.min(max, Math.max(min, Math.round(num * factor) / factor));
}

function normalizeFoodKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeAtwaterKcal(protein: number, carbs: number, fat: number): number {
  return Math.round(4 * protein + 4 * carbs + 9 * fat);
}

export function findBestCatalogMatch(
  rawName: string,
  catalog: FoodCatalogCandidate[],
): FoodCatalogCandidate | undefined {
  const normalizedTarget = normalizeFoodKey(rawName);
  if (!normalizedTarget) return undefined;
  const targetTokens = new Set(
    normalizedTarget.split(' ').filter((t) => t.length >= 3),
  );

  let best: FoodCatalogCandidate | undefined;
  let bestScore = 0;

  for (const item of catalog) {
    const cleanCatName = normalizeFoodKey(item.name);
    if (!cleanCatName) continue;
    if (cleanCatName === normalizedTarget) {
      return item;
    }

    let score = 0;
    if (
      normalizedTarget.includes(cleanCatName) ||
      cleanCatName.includes(normalizedTarget)
    ) {
      score += 4;
    }

    for (const alias of item.aliases) {
      const cleanAlias = normalizeFoodKey(alias);
      if (!cleanAlias) continue;
      if (cleanAlias === normalizedTarget) {
        score += 5;
      } else if (
        normalizedTarget.includes(cleanAlias) ||
        cleanAlias.includes(normalizedTarget)
      ) {
        score += 3;
      }
    }

    const catTokens = cleanCatName.split(' ').filter((t) => t.length >= 3);
    let overlap = 0;
    for (const token of catTokens) {
      if (targetTokens.has(token)) {
        overlap += 1;
      }
    }
    if (overlap > 0 && catTokens.length > 0) {
      score += (overlap / catTokens.length) * 3;
    }

    if (score > bestScore && score >= 2) {
      bestScore = score;
      best = item;
    }
  }

  return best;
}

export function verifyAndReconcileMealAnalysis(params: {
  rawFoods: RawDetectedFoodInput[];
  reportedConfidence: unknown;
  catalog: FoodCatalogCandidate[];
  userAllergies: string[];
}): VerifiedMealAnalysisResult {
  const normalizedAllergies = new Set(
    params.userAllergies.map((a) => a.trim().toUpperCase()).filter(Boolean),
  );
  const allergenWarnings = new Set<string>();
  const verificationWarnings = new Set<string>();

  const mergedByKey = new Map<
    string,
    {
      name: string;
      estimatedQuantity: number;
      unit: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      confidence: number;
    }
  >();

  for (const raw of params.rawFoods.slice(0, 20)) {
    const name = String(raw.name || 'Meal Item').trim().slice(0, 120) || 'Meal Item';
    const unit = String(raw.unit || 'g').trim().slice(0, 24) || 'g';
    const key = `${normalizeFoodKey(name) || name.toLowerCase()}::${unit.toLowerCase()}`;

    const estimatedQuantity = clamp(raw.estimatedQuantity, 0.1, 5000, 100);
    const protein = clamp(raw.protein, 0, 500, 0);
    const carbs = clamp(raw.carbs, 0, 1000, 0);
    const fat = clamp(raw.fat, 0, 500, 0);
    let calories = Math.round(clamp(raw.calories, 0, 5000, 0));
    const confidence = clamp(raw.confidence, 0, 1, 0.7, 2);

    const expectedAtwater = computeAtwaterKcal(protein, carbs, fat);
    if (calories === 0 && expectedAtwater > 0) {
      calories = Math.min(5000, expectedAtwater);
      verificationWarnings.add(
        `Calorie estimate for "${name}" derived via Atwater balance (${calories} kcal).`,
      );
    }

    const existing = mergedByKey.get(key);
    if (existing) {
      existing.estimatedQuantity = Math.min(
        5000,
        Math.round((existing.estimatedQuantity + estimatedQuantity) * 10) / 10,
      );
      existing.calories = Math.min(5000, existing.calories + calories);
      existing.protein = Math.min(500, Math.round((existing.protein + protein) * 10) / 10);
      existing.carbs = Math.min(1000, Math.round((existing.carbs + carbs) * 10) / 10);
      existing.fat = Math.min(500, Math.round((existing.fat + fat) * 10) / 10);
      existing.confidence = Math.min(existing.confidence, confidence);
    } else {
      mergedByKey.set(key, {
        name,
        estimatedQuantity,
        unit,
        calories,
        protein,
        carbs,
        fat,
        confidence,
      });
    }
  }

  const verifiedFoods: VerifiedDetectedFood[] = [];
  let catalogMatchedCount = 0;

  for (const item of mergedByKey.values()) {
    const matched = findBestCatalogMatch(item.name, params.catalog);
    if (matched) {
      catalogMatchedCount += 1;
      for (const alg of matched.allergens) {
        if (normalizedAllergies.has(alg.toUpperCase())) {
          allergenWarnings.add(`${item.name} matches profile allergen (${alg})`);
        }
      }
    }

    const atwaterExpectedKcal = computeAtwaterKcal(
      item.protein,
      item.carbs,
      item.fat,
    );
    const diff = Math.abs(item.calories - atwaterExpectedKcal);
    const tolerance = Math.max(40, atwaterExpectedKcal * 0.25);
    const atwaterConsistent =
      (item.protein === 0 && item.carbs === 0 && item.fat === 0) ||
      diff <= tolerance;

    let finalCalories = item.calories;
    if (!atwaterConsistent && atwaterExpectedKcal > 0) {
      if (item.calories > atwaterExpectedKcal * 2.2 || item.calories < atwaterExpectedKcal * 0.35) {
        verificationWarnings.add(
          `Adjusted "${item.name}" energy from ${item.calories} kcal toward macro balance (${atwaterExpectedKcal} kcal).`,
        );
        finalCalories = Math.min(5000, atwaterExpectedKcal);
      } else {
        verificationWarnings.add(
          `"${item.name}" reported ${item.calories} kcal vs Atwater macro estimate ${atwaterExpectedKcal} kcal — check portion weight.`,
        );
      }
    }

    if (item.confidence < 0.65) {
      verificationWarnings.add(
        `Low visual confidence on "${item.name}" (${Math.round(item.confidence * 100)}%) — verify item and grams.`,
      );
    }

    verifiedFoods.push({
      name: item.name,
      estimatedQuantity: item.estimatedQuantity,
      unit: item.unit,
      calories: finalCalories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      confidence: item.confidence,
      catalogItemId: matched?.id ?? null,
      catalogMatched: Boolean(matched),
      atwaterExpectedKcal,
      atwaterConsistent,
    });
  }

  const totalCalories = Math.round(
    verifiedFoods.reduce((acc, f) => acc + f.calories, 0),
  );
  const totalProtein =
    Math.round(verifiedFoods.reduce((acc, f) => acc + f.protein, 0) * 10) / 10;
  const totalCarbs =
    Math.round(verifiedFoods.reduce((acc, f) => acc + f.carbs, 0) * 10) / 10;
  const totalFat =
    Math.round(verifiedFoods.reduce((acc, f) => acc + f.fat, 0) * 10) / 10;

  const totalAtwater = computeAtwaterKcal(totalProtein, totalCarbs, totalFat);
  const totalDiff = Math.abs(totalCalories - totalAtwater);
  const atwaterVerified =
    totalDiff <= Math.max(45, totalAtwater * 0.2);

  if (!atwaterVerified) {
    verificationWarnings.add(
      `Meal total (${totalCalories} kcal) diverges from macro Atwater total (${totalAtwater} kcal) — adjust portions before logging.`,
    );
  }

  return {
    foods: verifiedFoods,
    totalCalories,
    totalProtein,
    totalCarbs,
    totalFat,
    confidence: clamp(params.reportedConfidence, 0, 1, 0.75, 2),
    allergenWarnings: Array.from(allergenWarnings),
    verificationWarnings: Array.from(verificationWarnings).slice(0, 8),
    atwaterVerified,
    catalogMatchedCount,
  };
}
