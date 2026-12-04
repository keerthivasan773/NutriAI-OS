import { Injectable, Logger } from '@nestjs/common';
import {
  LlmProvider,
  GenerateStructuredTextOptions,
  VisionAnalysisOptions,
  LlmResponse,
} from './llm.provider';

function tryExtractUntrustedJson(prompt: string): Record<string, any> | null {
  const marker = 'UNTRUSTED_USER_DATA_JSON:';
  const idx = prompt.indexOf(marker);
  if (idx === -1) {
    return null;
  }
  const after = prompt.slice(idx + marker.length).trim();
  const start = after.indexOf('{');
  const end = after.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    return null;
  }
  try {
    return JSON.parse(after.slice(start, end + 1)) as Record<string, any>;
  } catch {
    return null;
  }
}

@Injectable()
export class MockLlmProvider implements LlmProvider {
  private readonly logger = new Logger(MockLlmProvider.name);

  async generateStructuredText<T = any>(
    options: GenerateStructuredTextOptions,
  ): Promise<LlmResponse<T>> {
    this.logger.log(`MockLlmProvider generating structured text (${options.taskType ?? 'AUTO'})`);
    const taskType = options.taskType;
    const context = tryExtractUntrustedJson(options.prompt);

    let mockData: any;

    if (taskType === 'MEAL_PLAN') {
      mockData = this.buildMockMealPlan(context);
    } else if (taskType === 'VOICE_PARSE') {
      mockData = this.buildMockVoiceParse(context);
    } else if (taskType === 'MEAL_SLOT_SUBSTITUTE') {
      mockData = this.buildMockSlotSubstitute(context);
    } else if (taskType === 'WORKOUT_ASSIST') {
      mockData = this.buildMockWorkoutAssist(context);
    } else if (taskType === 'COACH_CHAT') {
      mockData = this.buildMockCoachChat(context);
    } else if (taskType === 'WEEKLY_SUMMARY') {
      mockData = this.buildMockWeeklySummary(context);
    } else if (taskType === 'TRANSFORMATION_RATIONALE') {
      mockData = {
        summary:
          typeof context?.baselineRationale === 'string'
            ? context.baselineRationale
            : 'Progress signals have been reviewed alongside nutrition adherence and recovery readiness.',
      };
    } else if (
      taskType === 'WORKOUT_COACH' ||
      (!taskType &&
        (options.prompt.includes('workout') ||
          options.prompt.includes('Coach') ||
          options.prompt.includes('strength') ||
          options.systemInstruction?.includes('strength and fitness coach')))
    ) {
      mockData = {
        title: 'Upper Body Strength Focus',
        summary:
          'A progressive upper-body session targeting chest, back, and shoulders based on your training history.',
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
            targetRpe: 8.0,
            restSeconds: 120,
            reasoning:
              'Selected based on your recent chest pressing volume and strength target.',
          },
          {
            name: 'Bent Over Barbell Row',
            muscleGroup: 'Back',
            equipment: 'Barbell',
            movementPattern: 'Pull',
            recommendedSets: 4,
            recommendedReps: '8-10',
            targetRpe: 8.0,
            restSeconds: 120,
            reasoning: 'Provides antagonist balance for chest pressing.',
          },
          {
            name: 'Overhead Dumbbell Press',
            muscleGroup: 'Shoulders',
            equipment: 'Dumbbell',
            movementPattern: 'Push',
            recommendedSets: 3,
            recommendedReps: '10-12',
            targetRpe: 7.5,
            restSeconds: 90,
            reasoning: 'Maintains shoulder overhead stability.',
          },
        ],
        progressionNotes: [
          'Increase weight by 2.5kg only if all sets meet target RPE.',
        ],
        safetyWarnings: [
          'Ensure thorough shoulder warm-up prior to heavy sets.',
        ],
        confidence: 0.94,
      };
    } else {
      mockData = {
        status: 'success',
        provider: 'MockLlmProvider',
        promptReceived: options.prompt,
        timestamp: new Date().toISOString(),
      };
    }

    return {
      data: mockData as T,
      rawText: JSON.stringify(mockData),
      promptTokens: 35,
      responseTokens: 110,
      durationMs: 45,
      modelName: 'mock-llm-v1',
    };
  }

  private buildMockMealPlan(context: Record<string, any> | null) {
    const daysCount = Math.min(7, Math.max(1, Number(context?.days) || 7));
    const mealsPerDay = Math.min(6, Math.max(3, Number(context?.mealsPerDay) || 4));
    const targetCalories = Math.max(1200, Number(context?.targetCalories) || 2000);
    const cuisine = typeof context?.cuisinePreference === 'string'
      ? context.cuisinePreference
      : 'PAN_INDIAN';
    const maxCookingMinutes = Math.min(180, Math.max(5, Number(context?.maxCookingMinutes) || 30));
    const dietary: string[] = Array.isArray(context?.dietaryRestrictions)
      ? context.dietaryRestrictions.map((d: string) => String(d).toUpperCase())
      : [];
    const allergies: string[] = Array.isArray(context?.allergiesExcluded)
      ? context.allergiesExcluded.map((a: string) => String(a).toLowerCase())
      : [];

    const hasDairyAllergy = allergies.some((a) => a.includes('dairy') || a.includes('milk'));
    const hasGlutenAllergy = allergies.some((a) => a.includes('gluten') || a.includes('wheat'));
    const isVegan = dietary.includes('VEGAN');
    const isVegetarian = dietary.includes('VEGETARIAN');

    const proteinSource =
      isVegan || hasDairyAllergy
        ? 'Spiced Chickpea & Tofu Curry'
        : isVegetarian
          ? 'Moong Dal Khichdi & Greens'
          : 'Grilled Herb Tofu & Quinoa Bowl';

    const carbBase = hasGlutenAllergy ? 'Steamed Red Rice' : 'Steamed Basmati Rice';

    const slotOrder = ['BREAKFAST', 'LUNCH', 'EVENING_SNACK', 'DINNER', 'PRE_WORKOUT', 'POST_WORKOUT'].slice(
      0,
      mealsPerDay,
    );

    const days = Array.from({ length: daysCount }, (_, i) => {
      const perSlotCal = Math.round(targetCalories / mealsPerDay);
      return {
        dayNumber: i + 1,
        slots: slotOrder.map((slotType, sIdx) => ({
          slotType,
          title:
            slotType === 'BREAKFAST'
              ? `Vegetable Poha Bowl (Day ${i + 1})`
              : slotType === 'LUNCH'
                ? `${proteinSource} + ${carbBase}`
                : slotType === 'EVENING_SNACK'
                  ? 'Roasted Chana & Fresh Fruit'
                  : `Moong Dal Tadka with ${carbBase}`,
          cuisine,
          calories: sIdx === 0 ? targetCalories - perSlotCal * (mealsPerDay - 1) : perSlotCal,
          proteinG: Math.round((perSlotCal * 0.28) / 4),
          carbsG: Math.round((perSlotCal * 0.44) / 4),
          fatG: Math.round((perSlotCal * 0.28) / 9),
          prepMinutes: Math.min(maxCookingMinutes, 20),
          ingredients: [
            { name: 'Yellow Moong Dal', quantity: 60, unit: 'g', category: 'GRAINS_PULSES' },
            { name: 'Flattened Rice (Poha)', quantity: 70, unit: 'g', category: 'GRAINS_PULSES' },
            { name: 'Spinach', quantity: 100, unit: 'g', category: 'PRODUCE' },
            { name: 'Olive Oil', quantity: 10, unit: 'ml', category: 'SPICES_OILS' },
          ],
          instructions: 'Prepared cleanly with measured household staples.',
        })),
      };
    });

    return {
      planName: `Adaptive ${daysCount}-Day ${cuisine} Plan`,
      days,
    };
  }

  private buildMockSlotSubstitute(context: Record<string, any> | null) {
    const targetCalories = Math.max(200, Number(context?.targetCalories) || 500);
    return {
      title: 'Roasted Chana & Quinoa Salad Bowl',
      cuisine: typeof context?.cuisine === 'string' ? context.cuisine : 'PAN_INDIAN',
      calories: targetCalories,
      proteinG: Math.round((targetCalories * 0.3) / 4),
      carbsG: Math.round((targetCalories * 0.45) / 4),
      fatG: Math.round((targetCalories * 0.25) / 9),
      prepMinutes: 15,
      ingredients: [
        { name: 'Roasted Chana', quantity: 80, unit: 'g', category: 'GRAINS_PULSES' },
        { name: 'Quinoa (Cooked)', quantity: 140, unit: 'g', category: 'GRAINS_PULSES' },
        { name: 'Cucumber & Tomato', quantity: 120, unit: 'g', category: 'PRODUCE' },
      ],
      instructions: 'Toss roasted chana with cooked quinoa, diced cucumber, tomato, lemon, and cumin.',
    };
  }

  private buildMockWorkoutAssist(context: Record<string, any> | null) {
    const mode = String(context?.mode || 'ADJUST_FATIGUE');
    const painAreas: string[] = Array.isArray(context?.painAreas) ? context.painAreas : [];
    const stoppedPatterns: string[] = Array.isArray(context?.stoppedPatterns)
      ? context.stoppedPatterns.map((p: string) => String(p).toUpperCase())
      : [];
    const safeCatalogOptions: string[] = Array.isArray(context?.safeCatalogOptions)
      ? context.safeCatalogOptions
      : [];
    const caution =
      painAreas.length > 0 ||
      stoppedPatterns.length > 0 ||
      Boolean(context?.requiresMedicalAttention);

    const firstSafeOption = safeCatalogOptions[0]
      ? String(safeCatalogOptions[0]).split(' (')[0].trim()
      : null;

    const fallbackSafeMovement = stoppedPatterns.includes('PUSH')
      ? 'Bodyweight Split Squat'
      : 'Dumbbell Goblet Squat';

    return {
      headline: caution
        ? 'Recovery-Modified Session Recommendation'
        : `Targeted Adaptation (${mode.replace(/_/g, ' ')})`,
      guidance: caution
        ? `Joint discomfort/fatigue noted (${painAreas.join(', ') || 'recovery check-in'}). Prioritizing low-impact, pain-free movement patterns today.`
        : 'Aligned sets, rep ranges, and rest intervals to your available equipment and readiness trend.',
      recommendedSwap: firstSafeOption || fallbackSafeMovement,
      adjustedSets: caution ? 2 : 3,
      adjustedRepRange: caution ? '10-12' : '8-10',
      restSeconds: 90,
      formCues: [
        'Control the eccentric lowering for 2 seconds with stable trunk bracing.',
        'Stop immediately before sharp discomfort or form breakdown.',
      ],
      isClinicalDiagnostic: false,
      recoveryCautionApplied: caution,
    };
  }

  private buildMockCoachChat(context: Record<string, any> | null) {
    const query = String(context?.userMessage || '').toLowerCase();
    const facts = context?.facts || {};
    const remainingKcal = facts?.todayNutrition?.remainingCalories;
    const stepsAvg = facts?.activity?.avgSteps7d;
    const weighIns = facts?.weight?.weighInCount14d ?? 0;

    let reply =
      'Reviewing your logged records: consistency across protein intake, daily movement, and recovery sleep drives sustainable body composition results.';

    if (query.includes('dinner') || query.includes('eat')) {
      reply =
        typeof remainingKcal === 'number'
          ? `You have approximately ${Math.round(remainingKcal)} kcal remaining today. Aim for a protein-forward, fiber-rich meal such as dal with steamed rice or paneer/tofu stir-fry balanced to fit that remaining budget.`
          : 'Log your earlier meals today or pick a balanced high-protein, high-fiber dinner (~25–35g protein) aligned with your daily target.';
    } else if (query.includes('plateau')) {
      reply =
        weighIns < 2
          ? 'You currently have fewer than 2 logged weigh-ins in the recent window, so there is not enough trend data to confirm a true plateau yet. Keep logging daily weigh-ins over 7–14 days for an accurate rolling average.'
          : `Based on your logged weigh-ins and ~${stepsAvg ?? 'tracked'} avg daily steps, holding nutrition adherence above 80% alongside consistent NEAT steps helps separate water fluctuations from true plateaus.`;
    } else if (query.includes('workout') || query.includes('adjust')) {
      reply =
        'Check today’s planned exercises against your readiness check-in: trim 1 set per compound lift if fatigue is elevated, and swap any movement pattern causing sharp joint discomfort.';
    }

    return {
      reply,
      actionItems: [
        'Keep tracking daily protein and steps consistently this week.',
        'Review your weekly coaching report on Progress before adjusting targets.',
      ],
      suggestedFollowUps: [
        'What should I eat for dinner?',
        'Why did my weight plateau?',
        'Adjust today’s workout',
      ],
    };
  }

  private buildMockWeeklySummary(context: Record<string, any> | null) {
    const sufficient = Boolean(context?.hasSufficientData);
    return {
      executiveSummary: sufficient
        ? 'Solid week of logged nutrition, training execution, and recovery check-ins. Keep prioritizing protein consistency and progressive overload while respecting readiness limits.'
        : 'Partial logging window recorded this week. Logging at least 2 weigh-ins, 2 nutrition days, or 1 completed session unlocks fuller weekly trend insights.',
      highlights: sufficient
        ? ['Consistent logging across key weekly transformation metrics.', 'Completed scheduled resistance or cardio training blocks cleanly.']
        : ['Started capturing baseline weekly transformation telemetry.'],
      focusNextWeek: [
        'Log morning weight at least 3 times under similar hydration conditions.',
        'Hit daily protein and step targets consistently across the upcoming 7 days.',
      ],
    };
  }

  private buildMockVoiceParse(context: Record<string, any> | null) {
    const rawTranscript =
      typeof context?.untrustedTranscript === 'string'
        ? context.untrustedTranscript
        : '';
    const lower = rawTranscript.toLowerCase();
    const candidates: Array<{
      id: string;
      name: string;
      aliases?: string[];
      caloriesPer100g: number;
      proteinPer100g: number;
      carbsPer100g: number;
      fatPer100g: number;
      commonServings?: Array<{ label: string; unit?: string; grams: number; isDefault?: boolean }>;
    }> = Array.isArray(context?.catalogCandidates) ? context.catalogCandidates : [];

    let mealType =
      typeof context?.mealTypeHint === 'string' ? context.mealTypeHint : 'LUNCH';
    if (!context?.mealTypeHint) {
      if (lower.includes('breakfast') || lower.includes('morning')) mealType = 'BREAKFAST';
      else if (lower.includes('dinner') || lower.includes('night')) mealType = 'DINNER';
      else if (lower.includes('snack') || lower.includes('evening')) mealType = 'EVENING_SNACK';
      else if (lower.includes('pre-workout') || lower.includes('pre workout')) mealType = 'PRE_WORKOUT';
      else if (lower.includes('post-workout') || lower.includes('post workout')) mealType = 'POST_WORKOUT';
    }

    const extractCountBefore = (keywords: string[]): number => {
      for (const kw of keywords) {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const m = lower.match(
          new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:x|g|grams?|rotis?|bowls?|katoris?|cups?|pieces?|eggs?|scoops?|slices?)?\\s*(?:of\\s+)?${escaped}`),
        );
        if (m) {
          const parsed = Number.parseFloat(m[1]);
          if (Number.isFinite(parsed) && parsed > 0) return parsed;
        }
        const mGram = lower.match(
          new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:g|grams?)\\s*(?:of\\s+)?${escaped}`),
        );
        if (mGram) {
          return Number.parseFloat(mGram[1]) / 100;
        }
      }
      return 1;
    };

    const foods: Array<{
      name: string;
      catalogItemId: string | null;
      matchSource: 'CATALOG' | 'AI_ESTIMATE';
      estimatedQuantity: number;
      unit: string;
      grams: number;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      confidence: number;
    }> = [];

    const defaults: Array<{
      match: string[];
      name: string;
      unit: string;
      gramsPerUnit: number;
      kcal: number;
      p: number;
      c: number;
      f: number;
    }> = [
      { match: ['roti', 'chapati', 'phulka'], name: 'Whole Wheat Roti', unit: 'roti', gramsPerUnit: 40, kcal: 104, p: 3.6, c: 20, f: 1.2 },
      { match: ['dal tadka', 'dal', 'lentil'], name: 'Dal Tadka (Yellow Toor Dal)', unit: 'bowl', gramsPerUnit: 200, kcal: 215, p: 11, c: 29, f: 6.5 },
      { match: ['rice', 'chawal', 'biryani'], name: 'Steamed Basmati Rice', unit: 'bowl', gramsPerUnit: 180, kcal: 234, p: 4.8, c: 50, f: 0.6 },
      { match: ['idli'], name: 'Steamed Idli', unit: 'idli', gramsPerUnit: 40, kcal: 52, p: 1.7, c: 10.8, f: 0.2 },
      { match: ['dosa'], name: 'Plain Dosa', unit: 'dosa', gramsPerUnit: 110, kcal: 185, p: 4.7, c: 30.8, f: 4.6 },
      { match: ['egg', 'anda'], name: 'Boiled Egg', unit: 'egg', gramsPerUnit: 50, kcal: 78, p: 6.3, c: 0.6, f: 5.3 },
      { match: ['chicken'], name: 'Grilled Chicken Breast', unit: 'serving', gramsPerUnit: 150, kcal: 248, p: 46.5, c: 0, f: 5.4 },
      { match: ['paneer'], name: 'Paneer (Indian Cottage Cheese)', unit: 'serving', gramsPerUnit: 100, kcal: 265, p: 18.3, c: 3.4, f: 20.8 },
      { match: ['oat'], name: 'Rolled Oats', unit: 'bowl', gramsPerUnit: 50, kcal: 190, p: 6.8, c: 33.5, f: 3.4 },
      { match: ['banana'], name: 'Banana', unit: 'piece', gramsPerUnit: 118, kcal: 105, p: 1.3, c: 27, f: 0.4 },
    ];

    const matchedIds = new Set<string>();
    const matchedDefaultNames = new Set<string>();
    const clauses = lower
      .split(/\b(?:and|with|,|\+|plus)\b/i)
      .map((c) => c.trim())
      .filter((c) => c.length > 0);

    for (const clause of clauses) {
      const gramMatch = clause.match(/(\d+(?:\.\d+)?)\s*(?:g|grams?)\b/i);
      const allCounts = Array.from(
        clause.matchAll(/\b([1-9]\d*(?:\.\d+)?)\s*(?:x|rotis?|chapatis?|bowls?|katoris?|cups?|pieces?|idlis?|dosas?|eggs?|scoops?|slices?)?\b/gi),
      );
      const lastPositiveCount = allCounts.length > 0 ? allCounts[allCounts.length - 1][1] : null;
      const matchedCatalog = candidates.find((c) => {
        if (matchedIds.has(c.id)) return false;
        const terms = [c.name.toLowerCase(), ...(c.aliases ?? []).map((a) => a.toLowerCase())];
        return terms.some((t) => {
          const baseWords = t.replace(/\(.*?\)/g, '').trim().split(/\s+/).filter((w) => w.length >= 3);
          return (
            clause.includes(t.replace(/\(.*?\)/g, '').trim()) ||
            (baseWords.length > 0 && baseWords.every((w) => clause.includes(w)))
          );
        });
      });

      if (matchedCatalog) {
        matchedIds.add(matchedCatalog.id);
        const servings = Array.isArray(matchedCatalog.commonServings)
          ? matchedCatalog.commonServings
          : [];
        const unitServing =
          servings.find((s) => s.unit && clause.includes(s.unit.toLowerCase())) ??
          servings.find((s) => s.isDefault) ??
          servings[0] ?? { label: '100g', unit: 'g', grams: 100 };

        let qty = lastPositiveCount ? Number.parseFloat(lastPositiveCount) : 1;
        let grams = unitServing.grams * qty;
        let unit = unitServing.unit || unitServing.label || 'serving';

        if (gramMatch) {
          grams = Number.parseFloat(gramMatch[1]);
          qty = grams;
          unit = 'g';
        }

        const scale = Math.max(0.05, grams / 100);
        foods.push({
          name: matchedCatalog.name,
          catalogItemId: matchedCatalog.id,
          matchSource: 'CATALOG',
          estimatedQuantity: Math.round(qty * 10) / 10,
          unit,
          grams: Math.round(grams * 10) / 10,
          calories: Math.round(matchedCatalog.caloriesPer100g * scale),
          protein: Math.round(matchedCatalog.proteinPer100g * scale * 10) / 10,
          carbs: Math.round(matchedCatalog.carbsPer100g * scale * 10) / 10,
          fat: Math.round(matchedCatalog.fatPer100g * scale * 10) / 10,
          confidence: 0.91,
        });
      } else {
        for (const item of defaults) {
          if (
            !matchedDefaultNames.has(item.name) &&
            item.match.some((kw) => clause.includes(kw))
          ) {
            matchedDefaultNames.add(item.name);
            const qty = extractCountBefore(item.match);
            foods.push({
              name: item.name,
              catalogItemId: null,
              matchSource: 'AI_ESTIMATE',
              estimatedQuantity: qty,
              unit: item.unit,
              grams: Math.round(item.gramsPerUnit * qty),
              calories: Math.round(item.kcal * qty),
              protein: Math.round(item.p * qty * 10) / 10,
              carbs: Math.round(item.c * qty * 10) / 10,
              fat: Math.round(item.f * qty * 10) / 10,
              confidence: 0.84,
            });
          }
        }
      }
    }

    if (foods.length === 0) {
      const snippet = rawTranscript.replace(/[^a-zA-Z0-9\s-]/g, '').trim().slice(0, 60) || 'Mixed Home Meal';
      foods.push({
        name: snippet,
        catalogItemId: null,
        matchSource: 'AI_ESTIMATE',
        estimatedQuantity: 1,
        unit: 'serving',
        grams: 200,
        calories: 280,
        protein: 14,
        carbs: 34,
        fat: 9,
        confidence: 0.62,
      });
    }

    const totalCalories = Math.round(foods.reduce((acc, f) => acc + f.calories, 0));
    const totalProtein = Math.round(foods.reduce((acc, f) => acc + f.protein, 0) * 10) / 10;
    const totalCarbs = Math.round(foods.reduce((acc, f) => acc + f.carbs, 0) * 10) / 10;
    const totalFat = Math.round(foods.reduce((acc, f) => acc + f.fat, 0) * 10) / 10;
    const minConfidence = Math.min(...foods.map((f) => f.confidence));

    return {
      mealName: foods.map((f) => f.name).slice(0, 2).join(' + '),
      mealType,
      foods,
      totalCalories,
      totalProtein,
      totalCarbs,
      totalFat,
      confidence: Math.round(minConfidence * 100) / 100,
      assumptions: [
        foods.some((f) => f.matchSource === 'CATALOG')
          ? 'Portions matched against NutriAI food catalog standard servings where available.'
          : 'Estimated standard serving sizes; adjust grams or quantities before logging.',
      ],
    };
  }

  async analyzeImage<T = any>(
    options: VisionAnalysisOptions,
  ): Promise<LlmResponse<T>> {
    this.logger.log(
      `MockLlmProvider analyzing image (${options.mimeType}, ${options.imageBuffer.length} bytes)`,
    );

    let extractedContext: Record<string, any> | null = null;
    const markers = ['UNTRUSTED_USER_HINTS:', 'UNTRUSTED_USER_DATA_JSON:'];
    for (const marker of markers) {
      const idx = options.prompt.indexOf(marker);
      if (idx >= 0) {
        try {
          extractedContext = JSON.parse(
            options.prompt.slice(idx + marker.length).trim(),
          ) as Record<string, any>;
          break;
        } catch {
          extractedContext = null;
        }
      }
    }

    const rawHint =
      typeof extractedContext?.untrustedMealHint === 'string'
        ? extractedContext.untrustedMealHint.trim()
        : '';

    let mockMealAnalysis: any;
    if (rawHint.length >= 2) {
      const parsed = this.buildMockVoiceParse({
        untrustedTranscript: rawHint,
        catalogCandidates: extractedContext?.catalogCandidates,
      });
      const foods = (parsed.foods ?? []).map((f: any) => ({
        name: f.name,
        estimatedQuantity: f.estimatedQuantity,
        unit: f.unit,
        calories: f.calories,
        protein: f.protein,
        carbs: f.carbs,
        fat: f.fat,
        confidence: f.confidence ?? 0.72,
      }));
      const totalCalories = Math.round(
        foods.reduce((acc: number, f: any) => acc + Number(f.calories || 0), 0),
      );
      const totalProtein =
        Math.round(
          foods.reduce((acc: number, f: any) => acc + Number(f.protein || 0), 0) * 10,
        ) / 10;
      const totalCarbs =
        Math.round(
          foods.reduce((acc: number, f: any) => acc + Number(f.carbs || 0), 0) * 10,
        ) / 10;
      const totalFat =
        Math.round(
          foods.reduce((acc: number, f: any) => acc + Number(f.fat || 0), 0) * 10,
        ) / 10;

      mockMealAnalysis = {
        mealName: foods.map((f: any) => f.name).slice(0, 3).join(' & ') || rawHint.slice(0, 60),
        mealType: parsed.mealType || 'LUNCH',
        foods,
        totalCalories,
        totalProtein,
        totalCarbs,
        totalFat,
        confidence: parsed.confidence ?? 0.72,
        assumptions: [
          'Demo fallback vision parser (GEMINI_API_KEY not configured) guided by your dish hint.',
          ...(Array.isArray(parsed.assumptions) ? parsed.assumptions : []),
        ],
      };
    } else {
      mockMealAnalysis = {
        mealName: 'Grilled Chicken Salad',
        mealType: 'LUNCH',
        foods: [
          {
            name: 'Grilled Chicken Breast',
            estimatedQuantity: 150,
            unit: 'g',
            calories: 240,
            protein: 46,
            carbs: 0,
            fat: 5,
            confidence: 0.74,
          },
          {
            name: 'Mixed Green Salad',
            estimatedQuantity: 100,
            unit: 'g',
            calories: 30,
            protein: 2,
            carbs: 5,
            fat: 0.5,
            confidence: 0.7,
          },
        ],
        totalCalories: 270,
        totalProtein: 48,
        totalCarbs: 5,
        totalFat: 5.5,
        confidence: 0.72,
        assumptions: [
          'Demo fallback vision preview (no GEMINI_API_KEY configured). Add a dish hint or configure GEMINI_API_KEY for live photo recognition.',
        ],
      };
    }

    return {
      data: mockMealAnalysis as T,
      rawText: JSON.stringify(mockMealAnalysis),
      promptTokens: 150,
      responseTokens: 120,
      durationMs: 120,
      modelName: 'mock-vision-v1',
    };
  }
}
