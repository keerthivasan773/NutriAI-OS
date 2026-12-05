import { z } from 'zod';

export const HHMM_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const UserRoleSchema = z.enum(['USER', 'ADMIN']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const PlanTierSchema = z.enum(['FREE', 'PRO']);
export type PlanTier = z.infer<typeof PlanTierSchema>;

export const BiologicalSexSchema = z.enum([
  'MALE',
  'FEMALE',
  'OTHER',
  'PREFER_NOT_TO_SAY',
]);
export type BiologicalSex = z.infer<typeof BiologicalSexSchema>;

export const ActivityLevelSchema = z.enum([
  'SEDENTARY',
  'LIGHTLY_ACTIVE',
  'MODERATELY_ACTIVE',
  'VERY_ACTIVE',
  'EXTRA_ACTIVE',
]);
export type ActivityLevel = z.infer<typeof ActivityLevelSchema>;

export const ExperienceLevelSchema = z.enum([
  'BEGINNER',
  'INTERMEDIATE',
  'ADVANCED',
]);
export type ExperienceLevel = z.infer<typeof ExperienceLevelSchema>;

export const TrainingEnvironmentSchema = z.enum(['GYM', 'HOME', 'MIXED']);
export type TrainingEnvironment = z.infer<typeof TrainingEnvironmentSchema>;

export const WeightUnitEnumSchema = z.enum(['KG', 'LB']);
export const NormalizedWeightUnitSchema = z
  .string()
  .transform((v) => v.toUpperCase())
  .pipe(WeightUnitEnumSchema);
export type WeightUnitEnum = z.infer<typeof WeightUnitEnumSchema>;

export const LengthUnitEnumSchema = z.enum(['CM', 'IN']);
export const NormalizedLengthUnitSchema = z
  .string()
  .transform((v) => v.toUpperCase())
  .pipe(LengthUnitEnumSchema);
export type LengthUnitEnum = z.infer<typeof LengthUnitEnumSchema>;

export const ThemePreferenceSchema = z.enum(['DARK', 'LIGHT']);
export const NormalizedThemePreferenceSchema = z
  .string()
  .transform((v) => v.toUpperCase())
  .pipe(ThemePreferenceSchema);
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>;

export const AiCoachToneSchema = z.enum([
  'SUPPORTIVE',
  'DIRECT',
  'ANALYTICAL',
]);
export type AiCoachTone = z.infer<typeof AiCoachToneSchema>;

export const TransformationGoalTypeSchema = z.enum([
  'MUSCLE_GAIN',
  'FAT_LOSS',
  'LEAN_GAIN',
  'RECOMP',
  'GENERAL_FITNESS',
  'STRENGTH',
]);
export type TransformationGoalType = z.infer<
  typeof TransformationGoalTypeSchema
>;

export const BodyFatEstimationMethodSchema = z.enum([
  'NAVY_TAPE',
  'BIA',
  'CALIPER',
  'USER_ENTERED',
]);
export type BodyFatEstimationMethod = z.infer<
  typeof BodyFatEstimationMethodSchema
>;

export const FOOD_CUISINE_OPTIONS = [
  'SOUTH_INDIAN',
  'NORTH_INDIAN',
  'PAN_INDIAN',
  'GLOBAL',
] as const;
export const FoodCuisineSchema = z.enum(FOOD_CUISINE_OPTIONS);
export type FoodCuisine = z.infer<typeof FoodCuisineSchema>;

export const DIETARY_TAG_OPTIONS = [
  'VEGETARIAN',
  'VEGAN',
  'EGGETARIAN',
  'NON_VEG',
  'GLUTEN_FREE',
  'DAIRY_FREE',
  'HIGH_PROTEIN',
] as const;
export const DietaryTagSchema = z.enum(DIETARY_TAG_OPTIONS);
export type DietaryTag = z.infer<typeof DietaryTagSchema>;

export const MEAL_TYPE_OPTIONS = [
  'BREAKFAST',
  'LUNCH',
  'EVENING_SNACK',
  'DINNER',
  'PRE_WORKOUT',
  'POST_WORKOUT',
] as const;
export const MealTypeSchema = z.enum(MEAL_TYPE_OPTIONS);
export type MealType = z.infer<typeof MealTypeSchema>;

export const AVAILABLE_EQUIPMENT_OPTIONS = [
  'BODYWEIGHT',
  'DUMBBELLS',
  'BARBELL',
  'KETTLEBELL',
  'RESISTANCE_BANDS',
  'PULL_UP_BAR',
  'BENCH',
  'CABLE_MACHINE',
  'SQUAT_RACK',
  'CARDIO_MACHINE',
  'FULL_GYM',
] as const;

export const DIETARY_PREFERENCE_OPTIONS = [
  'NO_RESTRICTION',
  'VEGETARIAN',
  'EGGETARIAN',
  'VEGAN',
  'PESCATARIAN',
  'HALAL',
  'JAIN',
  'KETO',
  'HIGH_PROTEIN',
] as const;

export const ALLERGY_OPTIONS = [
  'DAIRY',
  'PEANUTS',
  'TREE_NUTS',
  'GLUTEN',
  'SOY',
  'EGGS',
  'SHELLFISH',
  'FISH',
] as const;

export const REGIONAL_CUISINE_OPTIONS = [
  'PAN_INDIAN',
  'NORTH_INDIAN',
  'SOUTH_INDIAN',
  'GLOBAL',
] as const;

export const SessionUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string(),
  role: UserRoleSchema.optional().default('USER'),
  planTier: PlanTierSchema.optional().default('FREE'),
  authProvider: z.enum(['LOCAL', 'GOOGLE']).optional(),
  hasPassword: z.boolean().optional(),
  onboardingCompletedAt: z.string().nullable().optional().default(null),
});

export type SessionUser = z.infer<typeof SessionUserSchema>;

export const GoogleAuthStatusSchema = z.object({
  configured: z.boolean(),
  provider: z.literal('google'),
  message: z.string(),
});
export type GoogleAuthStatus = z.infer<typeof GoogleAuthStatusSchema>;

export const VerificationPurposeSchema = z.enum([
  'EMAIL_REGISTER',
  'EMAIL_LOGIN',
  'GOOGLE_SIGNUP',
  'GOOGLE_SIGNIN',
]);
export type VerificationPurpose = z.infer<typeof VerificationPurposeSchema>;

export const AuthChallengeInfoSchema = z.object({
  active: z.boolean(),
  purpose: VerificationPurposeSchema.optional(),
  maskedEmail: z.string().optional(),
  isNewUser: z.boolean().optional(),
  expiresAt: z.string().optional(),
});

export const AuthLoginOrRegisterResponseSchema = z.object({
  authenticated: z.boolean(),
  verificationRequired: z.boolean().optional().default(false),
  purpose: VerificationPurposeSchema.optional(),
  maskedEmail: z.string().optional(),
  expiresAt: z.string().optional(),
  resendCooldownSeconds: z.number().optional(),
  isNewUser: z.boolean().optional(),
  deliveryChannel: z.string().optional(),
  devPreviewCode: z.string().optional(),
  user: SessionUserSchema.nullable().optional(),
});

export const VerifyChallengeResponseSchema = z.object({
  authenticated: z.boolean(),
  user: SessionUserSchema,
  isNewUser: z.boolean().optional().default(false),
  redirectTo: z.string().optional().default('/'),
});

export const ResendChallengeResponseSchema = z.object({
  sent: z.boolean(),
  expiresAt: z.string(),
  resendCooldownSeconds: z.number().optional().default(60),
  deliveryChannel: z.string().optional(),
  devPreviewCode: z.string().optional(),
});

export const SessionResponseSchema = z.object({
  authenticated: z.boolean(),
  user: SessionUserSchema.nullable().optional(),
  expiresAtMs: z.number().nullable().optional(),
});

export const BodyMeasurementSchema = z.object({
  id: z.string().optional(),
  measuredAt: z.string().optional(),
  waistCm: z.number().min(40).max(200).nullable().optional(),
  chestCm: z.number().min(50).max(200).nullable().optional(),
  shouldersCm: z.number().min(60).max(200).nullable().optional(),
  armsCm: z.number().min(15).max(80).nullable().optional(),
  thighsCm: z.number().min(25).max(120).nullable().optional(),
  hipsCm: z.number().min(50).max(200).nullable().optional(),
  neckCm: z.number().min(25).max(70).nullable().optional(),
  estimatedBodyFatPct: z.number().min(3).max(65).nullable().optional(),
  estimationMethod: BodyFatEstimationMethodSchema.nullable().optional(),
  uncertaintyPct: z.number().min(1).max(15).nullable().optional(),
});

export type BodyMeasurement = z.infer<typeof BodyMeasurementSchema>;

export const ProjectedMilestoneSchema = z.object({
  week: z.number(),
  projectedWeightKg: z.number(),
  label: z.string(),
  isEstimate: z.boolean().optional().default(true),
});

export type ProjectedMilestone = z.infer<typeof ProjectedMilestoneSchema>;

export const ProjectedMilestonesEnvelopeSchema = z.object({
  milestones: z.array(ProjectedMilestoneSchema).optional(),
  bmrEstimate: z.number().optional(),
  tdeeEstimate: z.number().optional(),
  calculationMethod: z.string().optional(),
  uncertaintyKcalPct: z.number().optional(),
  minorAdvisory: z.boolean().optional(),
  bmrAssumption: z.string().optional(),
});

export const TransformationGoalSchema = z.object({
  id: z.string().optional(),
  goalType: TransformationGoalTypeSchema,
  targetRateKgPerWeek: z.number(),
  bmrKcal: z.number(),
  tdeeKcal: z.number(),
  targetCalories: z.number(),
  targetProteinG: z.number(),
  targetCarbsG: z.number(),
  targetFatG: z.number(),
  targetFiberG: z.number().optional().default(30),
  targetWaterMl: z.number(),
  calculationMethod: z.string().optional().default('MIFFLIN_ST_JEOR'),
  uncertaintyPct: z.number().optional().default(10),
  safetyFloorApplied: z.boolean().optional().default(false),
  projectedMilestones: z
    .union([z.array(ProjectedMilestoneSchema), ProjectedMilestonesEnvelopeSchema])
    .nullable()
    .optional(),
  isActive: z.boolean().optional().default(true),
});

export type TransformationGoal = z.infer<typeof TransformationGoalSchema>;

export const UserProfileSchema = z.object({
  id: z.string().optional(),
  userId: z.string().optional(),
  age: z.number().int().min(13).max(100).nullable().optional().default(null),
  sex: BiologicalSexSchema.nullable().optional().default(null),
  heightCm: z.number().min(100).max(250).nullable().optional().default(null),
  startingWeightKg: z.number().min(30).max(300).nullable().optional().default(null),
  currentWeightKg: z.number().min(30).max(300).nullable().optional().default(null),
  targetWeightKg: z.number().min(30).max(300).nullable().optional().default(null),
  activityLevel: ActivityLevelSchema.nullable().optional().default(null),
  experienceLevel: ExperienceLevelSchema.nullable().optional().default(null),
  trainingEnvironment: TrainingEnvironmentSchema.nullable().optional().default(null),
  availableEquipment: z.array(z.string()).optional().default([]),
  dietaryPreferences: z.array(z.string()).optional().default([]),
  allergies: z.array(z.string()).optional().default([]),
  regionalCuisine: z.string().nullable().optional().default(null),
  sleepTargetHours: z.number().min(4).max(12).nullable().optional().default(null),
  wakeTime: z.string().nullable().optional().default(null),
  bedTime: z.string().nullable().optional().default(null),
  weightUnit: NormalizedWeightUnitSchema.optional().default('KG'),
  lengthUnit: NormalizedLengthUnitSchema.optional().default('CM'),
  themePreference: NormalizedThemePreferenceSchema.optional().default('DARK'),
  aiCoachTone: AiCoachToneSchema.optional().default('SUPPORTIVE'),
  onboardingCompletedAt: z.string().nullable().optional().default(null),
  updatedAt: z.string().optional(),
});

export type UserProfile = z.infer<typeof UserProfileSchema>;

export const NutritionGoalSummarySchema = z.object({
  calories: z.number(),
  protein: z.number(),
  carbohydrates: z.number(),
  fat: z.number(),
  fiber: z.number(),
  sugar: z.number(),
  sodium: z.number(),
  water: z.number(),
});

export type NutritionGoalSummary = z.infer<typeof NutritionGoalSummarySchema>;

export const UserProfileResponseSchema = z.object({
  user: SessionUserSchema,
  profile: UserProfileSchema.nullable(),
  latestMeasurement: BodyMeasurementSchema.nullable().optional().default(null),
  activeGoal: TransformationGoalSchema.nullable().optional().default(null),
  onboardingCompleted: z.boolean().optional(),
});

export type UserProfileResponse = z.infer<typeof UserProfileResponseSchema>;

export const MetabolicSummarySchema = z.object({
  bmrKcal: z.number(),
  tdeeKcal: z.number(),
  uncertaintyPct: z.number(),
  calculationMethod: z.string(),
  safetyFloorApplied: z.boolean(),
  minorAdvisory: z.boolean().optional(),
  bmrAssumption: z.string().optional(),
});

export type MetabolicSummary = z.infer<typeof MetabolicSummarySchema>;

export const UserGoalsResponseSchema = z.object({
  activeGoal: TransformationGoalSchema.nullable(),
  nutritionGoal: NutritionGoalSummarySchema.nullable().optional().default(null),
  metabolicSummary: MetabolicSummarySchema.nullable().optional().default(null),
});

export type UserGoalsResponse = z.infer<typeof UserGoalsResponseSchema>;

export const OnboardingResponseSchema = z.object({
  profile: UserProfileSchema,
  measurement: BodyMeasurementSchema.nullable().optional().default(null),
  activeGoal: TransformationGoalSchema,
  nutritionGoal: NutritionGoalSummarySchema.optional(),
  metabolicSummary: MetabolicSummarySchema.nullable().optional().default(null),
  onboardingCompletedAt: z.string().nullable().optional(),
});

export type OnboardingResponse = z.infer<typeof OnboardingResponseSchema>;

export const GOAL_RATE_BOUNDS: Record<
  TransformationGoalType,
  { min: number; max: number; defaultRate: number; step: number }
> = {
  FAT_LOSS: { min: -1.0, max: -0.2, defaultRate: -0.5, step: 0.05 },
  MUSCLE_GAIN: { min: 0.0, max: 0.5, defaultRate: 0.25, step: 0.05 },
  STRENGTH: { min: 0.0, max: 0.5, defaultRate: 0.25, step: 0.05 },
  LEAN_GAIN: { min: 0.1, max: 0.35, defaultRate: 0.2, step: 0.05 },
  RECOMP: { min: -0.2, max: 0.2, defaultRate: 0.0, step: 0.05 },
  GENERAL_FITNESS: { min: -0.2, max: 0.2, defaultRate: 0.0, step: 0.05 },
};

export const OnboardingPayloadSchema = z
  .object({
    age: z.number().int('Age must be a whole number').min(13, 'Minimum age is 13').max(100, 'Maximum age is 100'),
    sex: BiologicalSexSchema.nullable().optional(),
    heightCm: z.number().finite().min(100, 'Height must be at least 100 cm').max(250, 'Height must be at most 250 cm'),
    currentWeightKg: z.number().finite().min(30, 'Weight must be at least 30 kg').max(300, 'Weight must be at most 300 kg'),
    targetWeightKg: z.number().finite().min(30, 'Target weight must be at least 30 kg').max(300, 'Target weight must be at most 300 kg'),
    activityLevel: ActivityLevelSchema,
    experienceLevel: ExperienceLevelSchema,
    trainingEnvironment: TrainingEnvironmentSchema,
    availableEquipment: z.array(z.string().trim().min(1).max(40)).max(25),
    dietaryPreferences: z.array(z.string().trim().min(1).max(40)).max(15),
    allergies: z.array(z.string().trim().min(1).max(40)).max(20),
    regionalCuisine: z.string().trim().max(40).nullable().optional(),
    sleepTargetHours: z.number().finite().min(4, 'Sleep target must be 4-12 hours').max(12, 'Sleep target must be 4-12 hours'),
    wakeTime: z.string().regex(HHMM_TIME_REGEX, 'Use HH:mm 24-hour format (e.g. 07:00)'),
    bedTime: z.string().regex(HHMM_TIME_REGEX, 'Use HH:mm 24-hour format (e.g. 23:00)'),
    weightUnit: WeightUnitEnumSchema,
    lengthUnit: LengthUnitEnumSchema,
    themePreference: ThemePreferenceSchema.optional(),
    aiCoachTone: AiCoachToneSchema.optional(),
    goalType: TransformationGoalTypeSchema,
    targetRateKgPerWeek: z.number().finite(),
    waistCm: z.number().finite().min(40).max(200).nullable().optional(),
    chestCm: z.number().finite().min(50).max(200).nullable().optional(),
    shouldersCm: z.number().finite().min(60).max(200).nullable().optional(),
    armsCm: z.number().finite().min(15).max(80).nullable().optional(),
    thighsCm: z.number().finite().min(25).max(120).nullable().optional(),
    hipsCm: z.number().finite().min(50).max(200).nullable().optional(),
    neckCm: z.number().finite().min(25).max(70).nullable().optional(),
    estimatedBodyFatPct: z.number().finite().min(3).max(65).nullable().optional(),
    estimationMethod: BodyFatEstimationMethodSchema.nullable().optional(),
    uncertaintyPct: z.number().finite().min(1).max(15).nullable().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const bounds = GOAL_RATE_BOUNDS[data.goalType];
    if (
      data.targetRateKgPerWeek < bounds.min - 0.001 ||
      data.targetRateKgPerWeek > bounds.max + 0.001
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['targetRateKgPerWeek'],
        message: `Target rate for ${data.goalType} must be between ${bounds.min} and ${bounds.max} kg/week`,
      });
    }

    if (
      data.estimationMethod === 'NAVY_TAPE' &&
      (data.estimatedBodyFatPct === null || data.estimatedBodyFatPct === undefined)
    ) {
      if (data.waistCm === null || data.waistCm === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['waistCm'],
          message: 'Waist measurement is required for Navy Tape estimation',
        });
      }
      if (data.neckCm === null || data.neckCm === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['neckCm'],
          message: 'Neck measurement is required for Navy Tape estimation',
        });
      }
      if (
        data.sex === 'FEMALE' &&
        (data.hipsCm === null || data.hipsCm === undefined)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['hipsCm'],
          message: 'Hip measurement is required for female Navy Tape estimation',
        });
      }
    }
  });

export type OnboardingPayload = z.infer<typeof OnboardingPayloadSchema>;

export const UpdateProfilePayloadSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
    age: z.number().int().min(13).max(100).optional(),
    sex: BiologicalSexSchema.nullable().optional(),
    heightCm: z.number().finite().min(100).max(250).optional(),
    currentWeightKg: z.number().finite().min(30).max(300).optional(),
    targetWeightKg: z.number().finite().min(30).max(300).optional(),
    activityLevel: ActivityLevelSchema.optional(),
    experienceLevel: ExperienceLevelSchema.optional(),
    trainingEnvironment: TrainingEnvironmentSchema.optional(),
    availableEquipment: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
    dietaryPreferences: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
    allergies: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    regionalCuisine: z.string().trim().max(40).nullable().optional(),
    sleepTargetHours: z.number().finite().min(4).max(12).optional(),
    wakeTime: z.string().regex(HHMM_TIME_REGEX, 'Use HH:mm 24-hour format').optional(),
    bedTime: z.string().regex(HHMM_TIME_REGEX, 'Use HH:mm 24-hour format').optional(),
    weightUnit: WeightUnitEnumSchema.optional(),
    lengthUnit: LengthUnitEnumSchema.optional(),
    themePreference: ThemePreferenceSchema.optional(),
    aiCoachTone: AiCoachToneSchema.optional(),
  })
  .strict();

export type UpdateProfilePayload = z.infer<typeof UpdateProfilePayloadSchema>;

export const UpdateGoalsPayloadSchema = z
  .object({
    goalType: TransformationGoalTypeSchema.optional(),
    targetRateKgPerWeek: z.number().finite().optional(),
    recalculate: z.boolean().optional(),
    targetCalories: z.number().finite().min(1200).max(6000).optional(),
    targetProteinG: z.number().finite().min(30).max(400).optional(),
    targetCarbsG: z.number().finite().min(20).max(800).optional(),
    targetFatG: z.number().finite().min(20).max(300).optional(),
    targetWaterMl: z.number().finite().min(1500).max(6000).optional(),
  })
  .strict();

export type UpdateGoalsPayload = z.infer<typeof UpdateGoalsPayloadSchema>;

// ─── Phase 2 Food Catalog, Custom Recipes, Substitutions & Analytics ──────────

export const CommonServingSchema = z.object({
  label: z.string(),
  unit: z.string().optional().default('serving'),
  grams: z.number(),
  isDefault: z.boolean().optional(),
});

export type CommonServing = z.infer<typeof CommonServingSchema>;

export const FoodCatalogItemSchema = z.object({
  id: z.string(),
  seedKey: z.string().nullable().optional().default(null),
  createdByUserId: z.string().nullable().optional().default(null),
  name: z.string(),
  aliases: z.array(z.string()).optional().default([]),
  regionalName: z.string().nullable().optional().default(null),
  cuisine: FoodCuisineSchema,
  category: z.string(),
  barcode: z.string().nullable().optional().default(null),
  barcodeSource: z.string().nullable().optional(),
  brandName: z.string().nullable().optional(),
  caloriesPer100g: z.number(),
  proteinPer100g: z.number(),
  carbsPer100g: z.number(),
  fatPer100g: z.number(),
  fiberPer100g: z.number().nullable().optional().default(null),
  sugarPer100g: z.number().nullable().optional().default(null),
  sodiumMgPer100g: z.number().nullable().optional().default(null),
  allergens: z.array(z.string()).optional().default([]),
  dietaryTags: z.array(z.string()).optional().default([]),
  commonServings: z.array(CommonServingSchema).optional().default([]),
  isVerified: z.boolean().optional().default(false),
  isFavorite: z.boolean().optional().default(false),
  useCount: z.number().optional().default(0),
  lastUsedAt: z.string().nullable().optional().default(null),
});

export type FoodCatalogItem = z.infer<typeof FoodCatalogItemSchema>;

export const FoodSearchResponseSchema = z.object({
  items: z.array(FoodCatalogItemSchema),
  meta: z.object({
    total: z.number(),
    limit: z.number(),
    offset: z.number(),
  }),
  appliedFilters: z
    .object({
      cuisine: FoodCuisineSchema.nullable().optional(),
      dietaryTag: z.string().nullable().optional(),
      excludedAllergens: z.array(z.string()).optional().default([]),
      respectProfile: z.boolean().optional(),
    })
    .optional(),
});

export type FoodSearchResponse = z.infer<typeof FoodSearchResponseSchema>;

export const CreateCustomFoodPayloadSchema = z.object({
  name: z.string().trim().min(1, 'Food name is required').max(100),
  aliases: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
  cuisine: FoodCuisineSchema,
  category: z.string().trim().min(1, 'Category is required').max(50),
  barcode: z
    .string()
    .trim()
    .regex(/^\d{8,14}$/, 'Barcode must be 8 to 14 digits')
    .optional(),
  brandName: z.string().trim().min(1).max(80).optional(),
  caloriesPer100g: z.number().finite().min(0).max(1000),
  proteinPer100g: z.number().finite().min(0).max(100),
  carbsPer100g: z.number().finite().min(0).max(100),
  fatPer100g: z.number().finite().min(0).max(100),
  fiberPer100g: z.number().finite().min(0).max(100).nullable().optional(),
  sugarPer100g: z.number().finite().min(0).max(100).nullable().optional(),
  sodiumMgPer100g: z.number().finite().min(0).max(40000).nullable().optional(),
  allergens: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
  dietaryTags: z.array(DietaryTagSchema).max(10).optional(),
  commonServings: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        unit: z.string().trim().min(1).max(30),
        grams: z.number().finite().min(0.1).max(5000),
        isDefault: z.boolean().optional(),
      }),
    )
    .min(1, 'At least one serving preset is required')
    .max(10),
});

export type CreateCustomFoodPayload = z.infer<typeof CreateCustomFoodPayloadSchema>;

export const ToggleFavoriteResponseSchema = z.object({
  foodItemId: z.string(),
  isFavorite: z.boolean(),
});

export type ToggleFavoriteResponse = z.infer<typeof ToggleFavoriteResponseSchema>;

export const RecipeIngredientSchema = z.object({
  foodItemId: z.string().nullable().optional(),
  name: z.string(),
  grams: z.number(),
  servingLabel: z.string().nullable().optional(),
  calories: z.number().optional(),
  protein: z.number().optional(),
  carbs: z.number().optional(),
  fat: z.number().optional(),
  fiber: z.number().nullable().optional(),
});

export type RecipeIngredient = z.infer<typeof RecipeIngredientSchema>;

export const CustomRecipeSchema = z.object({
  id: z.string(),
  userId: z.string().optional(),
  name: z.string(),
  servings: z.number(),
  instructions: z.string().nullable().optional().default(null),
  ingredients: z.array(RecipeIngredientSchema),
  caloriesPerServing: z.number(),
  proteinPerServing: z.number(),
  carbsPerServing: z.number(),
  fatPerServing: z.number(),
  fiberPerServing: z.number().nullable().optional().default(null),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export type CustomRecipe = z.infer<typeof CustomRecipeSchema>;

export const CreateCustomRecipePayloadSchema = z.object({
  name: z.string().trim().min(1, 'Recipe name is required').max(120),
  servings: z.number().finite().min(0.01, 'Servings must be greater than 0').max(100),
  instructions: z.string().trim().max(2000).optional(),
  ingredients: z
    .array(
      z.object({
        foodItemId: z.string().uuid().optional(),
        name: z.string().trim().min(1).max(120),
        grams: z.number().finite().min(0.01).max(10000),
        servingLabel: z.string().trim().max(60).optional(),
        calories: z.number().finite().min(0).max(20000),
        protein: z.number().finite().min(0).max(2000),
        carbs: z.number().finite().min(0).max(2000),
        fat: z.number().finite().min(0).max(2000),
        fiber: z.number().finite().min(0).max(1000).nullable().optional(),
      }),
    )
    .min(1, 'Add at least one ingredient')
    .max(50),
});

export type CreateCustomRecipePayload = z.infer<typeof CreateCustomRecipePayloadSchema>;

export const FoodSubstituteSchema = z.object({
  foodItem: FoodCatalogItemSchema,
  recommendedGrams: z.number(),
  calories: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
  fiber: z.number().nullable().optional().default(null),
  calorieDiff: z.number().optional(),
  proteinDiff: z.number().optional(),
  matchScore: z.number().optional(),
  reason: z.string().optional(),
});

export type FoodSubstitute = z.infer<typeof FoodSubstituteSchema>;

export const FoodSubstitutesResponseSchema = z.object({
  sourceFoodId: z.string().optional(),
  sourceFood: FoodCatalogItemSchema.optional(),
  targetGrams: z.number().optional(),
  substitutes: z.array(FoodSubstituteSchema),
  allergenProfileIncomplete: z.boolean().optional().default(false),
  allergenWarning: z.string().nullable().optional().default(null),
  appliedFilters: z
    .object({
      excludedAllergens: z.array(z.string()).optional().default([]),
      dietaryPreferences: z.array(z.string()).optional().default([]),
      regionalCuisine: z.string().nullable().optional().default(null),
    })
    .optional(),
});

export type FoodSubstitutesResponse = z.infer<typeof FoodSubstitutesResponseSchema>;

export const FoodResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  calories: z.number(),
  protein: z.number(),
  carbohydrates: z.number(),
  fat: z.number(),
  servingSize: z.number(),
  servingUnit: z.string(),
  fiber: z.number().nullable().optional(),
  sugar: z.number().nullable().optional(),
  sodium: z.number().nullable().optional(),
  catalogItemId: z.string().nullable().optional(),
});

export type FoodResponse = z.infer<typeof FoodResponseSchema>;

export const MealResponseSchema = z.object({
  id: z.string(),
  mealType: z.string(),
  timestamp: z.string(),
  foods: z.array(FoodResponseSchema),
});

export type MealResponse = z.infer<typeof MealResponseSchema>;

export const WaterLogResponseSchema = z.object({
  amount: z.number(),
  unit: z.string(),
  timestamp: z.string(),
});

export const MicronutrientCoverageSchema = z.object({
  fiberTrackedFoods: z.number().optional(),
  sugarTrackedFoods: z.number().optional(),
  sodiumTrackedFoods: z.number().optional(),
  totalFoods: z.number().optional(),
});

export type MicronutrientCoverage = z.infer<typeof MicronutrientCoverageSchema>;

export const DailyNutritionRemainingSchema = z.object({
  calories: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
  fiber: z.number().nullable().optional(),
  water: z.number().optional(),
});

export const DailyNutritionResponseSchema = z.object({
  date: z.string(),
  summary: z.object({
    totalCalories: z.number(),
    totalProtein: z.number(),
    totalCarbs: z.number(),
    totalFat: z.number(),
    totalFiber: z.number().nullable().optional(),
    totalSugar: z.number().nullable().optional(),
    totalSodium: z.number().nullable().optional(),
    micronutrientCoverage: MicronutrientCoverageSchema.nullable().optional(),
  }),
  remaining: DailyNutritionRemainingSchema.optional(),
  goals: NutritionGoalSummarySchema,
  meals: z.array(MealResponseSchema),
  waterLogs: z.array(WaterLogResponseSchema),
});

export type DailyNutritionResponse = z.infer<typeof DailyNutritionResponseSchema>;

export const LogMealFoodInputSchema = z.object({
  name: z.string().trim().min(1, 'Food name is required').max(160),
  calories: z.number().finite().min(0).max(10000),
  protein: z.number().finite().min(0).max(1000),
  carbs: z.number().finite().min(0).max(1000),
  fat: z.number().finite().min(0).max(1000),
  servingSize: z.number().finite().min(0.01).max(10000),
  servingUnit: z.string().trim().min(1).max(40),
  fiber: z.number().finite().min(0).max(500).nullable().optional(),
  sugar: z.number().finite().min(0).max(500).nullable().optional(),
  sodium: z.number().finite().min(0).max(50000).nullable().optional(),
  catalogItemId: z.string().uuid().optional(),
});

export type LogMealFoodInput = z.infer<typeof LogMealFoodInputSchema>;

export const LogMealPayloadSchema = z.object({
  mealType: MealTypeSchema,
  timestamp: z.string(),
  foods: z.array(LogMealFoodInputSchema).min(1, 'Add at least one food item').max(50),
});

export type LogMealPayload = z.infer<typeof LogMealPayloadSchema>;

export const NutritionAnalyticsDaySchema = z.object({
  date: z.string(),
  calories: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
  fiber: z.number().nullable().optional(),
  waterMl: z.number().optional().default(0),
  mealCount: z.number().optional(),
  hasLogs: z.boolean().optional(),
});

export type NutritionAnalyticsDay = z.infer<typeof NutritionAnalyticsDaySchema>;

export const NutritionAnalyticsResponseSchema = z.object({
  range: z.enum(['7d', '30d']),
  daysInRange: z.number().optional(),
  daysLogged: z.number(),
  hasSufficientData: z.boolean(),
  insufficientData: z.boolean().optional(),
  message: z.string().nullable().optional(),
  averages: z
    .object({
      calories: z.number().nullable(),
      protein: z.number().nullable(),
      carbs: z.number().nullable(),
      fat: z.number().nullable(),
      fiber: z.number().nullable().optional(),
      waterMl: z.number().nullable().optional(),
    })
    .nullable()
    .optional(),
  adherencePct: z.number().nullable().optional(),
  proteinConsistencyPct: z.number().nullable().optional(),
  macroSplitPct: z
    .object({
      protein: z.number(),
      carbs: z.number(),
      fat: z.number(),
    })
    .nullable()
    .optional(),
  goals: NutritionGoalSummarySchema.optional(),
  dailySeries: z.array(NutritionAnalyticsDaySchema),
});

export type NutritionAnalyticsResponse = z.infer<
  typeof NutritionAnalyticsResponseSchema
>;

export const UpdateNutritionGoalsPayloadSchema = z.object({
  calories: z.number().finite().min(1200, 'Minimum 1200 kcal').max(6000, 'Maximum 6000 kcal'),
  protein: z.number().finite().min(30, 'Minimum 30g protein').max(400, 'Maximum 400g protein'),
  carbohydrates: z.number().finite().min(20, 'Minimum 20g carbs').max(800, 'Maximum 800g carbs'),
  fat: z.number().finite().min(20, 'Minimum 20g fat').max(300, 'Maximum 300g fat'),
  fiber: z.number().finite().min(5, 'Minimum 5g fiber').max(100, 'Maximum 100g fiber').optional(),
  water: z.number().finite().min(500, 'Minimum 500 ml').max(10000, 'Maximum 10000 ml'),
});

export type UpdateNutritionGoalsPayload = z.infer<
  typeof UpdateNutritionGoalsPayloadSchema
>;

export const ExerciseSetSchema = z.object({
  id: z.string(),
  setNumber: z.number(),
  reps: z.number(),
  weight: z.number(),
  rpe: z.number().nullable().optional(),
  isCompleted: z.boolean(),
});

export const ExerciseSchema = z.object({
  id: z.string(),
  catalogItemId: z.string().nullable().optional(),
  name: z.string(),
  muscleGroup: z.string(),
  equipment: z.string(),
  movementPattern: z.string(),
  restSeconds: z.number().nullable().optional(),
  notes: z.string().nullable().optional(),
  sets: z.array(ExerciseSetSchema),
});

export const PersonalRecordTypeSchema = z.enum([
  'MAX_WEIGHT',
  'ESTIMATED_1RM',
  'MAX_VOLUME_SET',
]);

export type PersonalRecordType = z.infer<typeof PersonalRecordTypeSchema>;

export const UnlockedPersonalRecordSchema = z.object({
  exerciseId: z.string(),
  exerciseName: z.string(),
  recordType: z.string(),
  value: z.number(),
  previousValue: z.number().nullable().optional(),
  unit: z.string(),
});

export type UnlockedPersonalRecord = z.infer<typeof UnlockedPersonalRecordSchema>;

export const WorkoutSessionSchema = z.object({
  id: z.string(),
  workoutId: z.string(),
  planDayId: z.string().nullable().optional(),
  workoutName: z.string(),
  date: z.string(),
  duration: z.number(),
  caloriesBurned: z.number(),
  isCalorieEstimate: z.boolean().optional(),
  calorieEstimationMethod: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  status: z.string(),
  completedAt: z.string().nullable().optional(),
  exercises: z.array(ExerciseSchema),
  newlyUnlockedPrs: z.array(UnlockedPersonalRecordSchema).optional(),
});

export type WorkoutSession = z.infer<typeof WorkoutSessionSchema>;

export const ExerciseMovementPatternSchema = z.enum([
  'PUSH',
  'PULL',
  'LEGS',
  'CORE',
  'CARDIO',
]);

export type ExerciseMovementPattern = z.infer<typeof ExerciseMovementPatternSchema>;

export const ExerciseCatalogItemSchema = z.object({
  id: z.string(),
  seedKey: z.string().nullable().optional(),
  createdByUserId: z.string().nullable().optional(),
  name: z.string(),
  aliases: z.array(z.string()).default([]),
  primaryMuscle: z.string(),
  secondaryMuscles: z.array(z.string()).default([]),
  equipment: z.string(),
  movementPattern: z.string(),
  visualCategory: z.string().optional().default('STRENGTH'),
  environment: z.array(TrainingEnvironmentSchema).default([]),
  difficulty: ExperienceLevelSchema.optional().default('BEGINNER'),
  instructions: z.array(z.string()).default([]),
  defaultSets: z.number(),
  defaultRepMin: z.number(),
  defaultRepMax: z.number(),
  defaultRestSeconds: z.number(),
  isCompound: z.boolean(),
  isVerified: z.boolean(),
});

export type ExerciseCatalogItem = z.infer<typeof ExerciseCatalogItemSchema>;

export const ExerciseCatalogResponseSchema = z.object({
  items: z.array(ExerciseCatalogItemSchema),
  meta: z.object({
    total: z.number(),
    limit: z.number(),
    offset: z.number(),
  }),
});

export type ExerciseCatalogResponse = z.infer<typeof ExerciseCatalogResponseSchema>;

export const CreateCustomExercisePayloadSchema = z
  .object({
    name: z.string().trim().min(2, 'Exercise name required').max(80),
    primaryMuscle: z.string().trim().min(2, 'Primary muscle required').max(40),
    secondaryMuscles: z.array(z.string().trim().max(40)).max(8).optional(),
    equipment: z.string().trim().min(2).max(40),
    movementPattern: ExerciseMovementPatternSchema,
    environment: z.array(TrainingEnvironmentSchema).max(3).optional(),
    difficulty: ExperienceLevelSchema.optional(),
    instructions: z.array(z.string().trim().max(240)).max(10).optional(),
    defaultSets: z.number().int().min(1).max(12).optional(),
    defaultRepMin: z.number().int().min(1).max(100).optional(),
    defaultRepMax: z.number().int().min(1).max(100).optional(),
    defaultRestSeconds: z.number().int().min(15).max(600).optional(),
    isCompound: z.boolean().optional(),
  })
  .strict();

export type CreateCustomExercisePayload = z.infer<
  typeof CreateCustomExercisePayloadSchema
>;

export const WorkoutSplitTypeSchema = z.enum([
  'PUSH_PULL_LEGS',
  'UPPER_LOWER',
  'FULL_BODY',
  'BRO_SPLIT',
  'CUSTOM',
]);

export type WorkoutSplitType = z.infer<typeof WorkoutSplitTypeSchema>;

export const WorkoutPlanExerciseSchema = z.object({
  id: z.string(),
  planDayId: z.string(),
  catalogItemId: z.string().nullable().optional(),
  exerciseName: z.string(),
  muscleGroup: z.string(),
  equipment: z.string(),
  movementPattern: z.string(),
  orderIndex: z.number(),
  targetSets: z.number(),
  repRangeMin: z.number(),
  repRangeMax: z.number(),
  restSeconds: z.number(),
  targetRpe: z.number().nullable().optional(),
  notes: z.string().nullable().optional(),
  catalogItem: z
    .object({
      instructions: z.array(z.string()).default([]),
      visualCategory: z.string().optional(),
      isCompound: z.boolean().optional(),
    })
    .nullable()
    .optional(),
});

export type WorkoutPlanExercise = z.infer<typeof WorkoutPlanExerciseSchema>;

export const WorkoutPlanDaySchema = z.object({
  id: z.string(),
  planId: z.string(),
  dayNumber: z.number(),
  name: z.string(),
  focusMuscles: z.array(z.string()).default([]),
  estimatedMinutes: z.number(),
  exercises: z.array(WorkoutPlanExerciseSchema),
});

export type WorkoutPlanDay = z.infer<typeof WorkoutPlanDaySchema>;

export const WorkoutPlanSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string(),
  splitType: WorkoutSplitTypeSchema,
  daysPerWeek: z.number(),
  environment: TrainingEnvironmentSchema,
  experienceLevel: ExperienceLevelSchema,
  isActive: z.boolean(),
  notes: z.string().nullable().optional(),
  days: z.array(WorkoutPlanDaySchema),
});

export type WorkoutPlan = z.infer<typeof WorkoutPlanSchema>;

export const SavedWorkoutPlanSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  splitType: WorkoutSplitTypeSchema,
  daysPerWeek: z.number(),
  environment: TrainingEnvironmentSchema,
  experienceLevel: ExperienceLevelSchema,
  isActive: z.boolean(),
  createdAt: z.string(),
});

export const CurrentWorkoutPlanResponseSchema = z.object({
  activePlan: WorkoutPlanSchema.nullable(),
  suggestedNextDayId: z.string().nullable(),
  savedPlans: z.array(SavedWorkoutPlanSummarySchema),
});

export type CurrentWorkoutPlanResponse = z.infer<
  typeof CurrentWorkoutPlanResponseSchema
>;

export const OverloadActionSchema = z.enum([
  'INCREASE_WEIGHT',
  'INCREASE_REPS',
  'MAINTAIN',
  'REDUCE_VOLUME',
  'RECOVERY_DELOAD',
  'INSUFFICIENT_HISTORY',
]);

export type OverloadAction = z.infer<typeof OverloadActionSchema>;

export const OverloadEvidenceSessionSchema = z.object({
  sessionId: z.string(),
  date: z.string(),
  topWeightKg: z.number(),
  avgReps: z.number(),
  totalCompletedSets: z.number(),
  avgRpe: z.number().nullable(),
  bestEstimated1RmKg: z.number().nullable(),
});

export const OverloadSuggestionSchema = z.object({
  exerciseName: z.string(),
  catalogItemId: z.string().nullable().optional(),
  action: OverloadActionSchema,
  confidence: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  sessionsAnalyzed: z.number(),
  currentTopWeightKg: z.number().nullable(),
  suggestedWeightKg: z.number().nullable(),
  targetRepMin: z.number(),
  targetRepMax: z.number(),
  suggestedTargetReps: z.number().nullable(),
  reason: z.string(),
  evidence: z.array(OverloadEvidenceSessionSchema),
});

export type OverloadSuggestion = z.infer<typeof OverloadSuggestionSchema>;

export const OverloadSuggestionsResponseSchema = z.object({
  completedSessionsCount: z.number(),
  hasSufficientData: z.boolean(),
  suggestions: z.array(OverloadSuggestionSchema),
});

export type OverloadSuggestionsResponse = z.infer<
  typeof OverloadSuggestionsResponseSchema
>;

export const PersonalRecordItemSchema = z.object({
  id: z.string(),
  sessionId: z.string().nullable().optional(),
  exerciseId: z.string(),
  exerciseName: z.string(),
  recordType: z.string(),
  value: z.number(),
  unit: z.string(),
  achievedDate: z.string(),
  notes: z.string().nullable().optional(),
});

export const PersonalRecordsResponseSchema = z.object({
  records: z.array(PersonalRecordItemSchema),
});

export type PersonalRecordsResponse = z.infer<
  typeof PersonalRecordsResponseSchema
>;

export const ExerciseHistoryPointSchema = z.object({
  sessionId: z.string(),
  date: z.string(),
  workoutName: z.string(),
  topWeightKg: z.number().nullable(),
  totalVolumeKg: z.number(),
  bestEstimated1RmKg: z.number().nullable(),
  avgRpe: z.number().nullable(),
  sets: z.array(
    z.object({
      setNumber: z.number(),
      reps: z.number(),
      weightKg: z.number(),
      rpe: z.number().nullable(),
      isCompleted: z.boolean(),
      estimated1RmKg: z.number().nullable(),
    }),
  ),
});

export const ExerciseHistoryResponseSchema = z.object({
  exerciseName: z.string(),
  hasSufficientData: z.boolean(),
  sessionsCount: z.number(),
  personalRecords: z.array(
    z.object({
      id: z.string(),
      recordType: z.string(),
      value: z.number(),
      unit: z.string(),
      achievedDate: z.string(),
    }),
  ),
  history: z.array(ExerciseHistoryPointSchema),
});

export type ExerciseHistoryResponse = z.infer<
  typeof ExerciseHistoryResponseSchema
>;

export const WorkoutHistoryResponseSchema = z.object({
  data: z.array(WorkoutSessionSchema),
  meta: z.object({
    limit: z.number(),
    offset: z.number(),
    total: z.number(),
  }),
});

export type WorkoutHistoryResponse = z.infer<typeof WorkoutHistoryResponseSchema>;

export const AiStatusSchema = z.object({
  status: z.string(),
  provider: z.string(),
  model: z.string(),
  isConfigured: z.boolean(),
  timestamp: z.string(),
});

export type AiStatus = z.infer<typeof AiStatusSchema>;

export const WorkoutCoachRecommendationSchema = z.object({
  title: z.string(),
  summary: z.string(),
  focus: z.string(),
  estimatedDurationMinutes: z.number(),
  exercises: z.array(
    z.object({
      name: z.string(),
      muscleGroup: z.string(),
      equipment: z.string(),
      movementPattern: z.string(),
      recommendedSets: z.number(),
      recommendedReps: z.string(),
      targetRpe: z.number().optional(),
      restSeconds: z.number(),
      reasoning: z.string(),
    }),
  ),
  progressionNotes: z.array(z.string()),
  safetyWarnings: z.array(z.string()),
  confidence: z.number(),
});

export type WorkoutCoachRecommendation = z.infer<typeof WorkoutCoachRecommendationSchema>;

export const ActivitySourceSchema = z.enum([
  'MANUAL',
  'APPLE_HEALTH',
  'HEALTH_CONNECT',
  'GOOGLE_FIT',
  'GARMIN',
  'STRAVA',
  'FITBIT',
  'OTHER_WEARABLE',
]);

export type ActivitySource = z.infer<typeof ActivitySourceSchema>;

export const CardioActivityTypeSchema = z.enum([
  'WALKING',
  'RUNNING',
  'CYCLING',
  'SWIMMING',
  'ROWING',
  'HIIT',
  'ELLIPTICAL',
  'STAIR_CLIMBER',
  'SPORTS',
  'OTHER',
]);

export type CardioActivityType = z.infer<typeof CardioActivityTypeSchema>;

export const CardioIntensitySchema = z.enum([
  'LIGHT',
  'MODERATE',
  'VIGOROUS',
  'MAX_EFFORT',
]);

export type CardioIntensity = z.infer<typeof CardioIntensitySchema>;

export const CardioSessionItemSchema = z.object({
  id: z.string(),
  date: z.string(),
  activityType: CardioActivityTypeSchema,
  intensity: CardioIntensitySchema,
  startedAt: z.string(),
  endedAt: z.string(),
  durationMinutes: z.number(),
  distanceKm: z.number().nullable().optional(),
  avgHeartRateBpm: z.number().nullable().optional(),
  metValue: z.number(),
  caloriesBurned: z.number(),
  isCalorieEstimate: z.boolean(),
  source: ActivitySourceSchema,
  notes: z.string().nullable().optional(),
});

export const DailyActivityResponseSchema = z.object({
  date: z.string(),
  dailyLog: z
    .object({
      id: z.string(),
      date: z.string(),
      steps: z.number(),
      activeMinutes: z.number(),
      distanceKm: z.number().nullable().optional(),
      estimatedActiveKcal: z.number(),
      stepGoal: z.number(),
      includesCardioBurn: z.boolean(),
      source: ActivitySourceSchema,
      isCalorieEstimate: z.boolean().optional(),
    })
    .nullable(),
  cardioSessions: z.array(CardioSessionItemSchema),
  summary: z.object({
    steps: z.number(),
    stepGoal: z.number(),
    activeMinutes: z.number(),
    distanceKm: z.number(),
    isCalorieEstimate: z.boolean(),
    stepsEstimatedCalories: z.number(),
    cardioEstimatedCalories: z.number(),
    workoutEstimatedCalories: z.number(),
    deduplicatedActiveCalories: z.number(),
    deduplicationApplied: z.boolean(),
    deduplicationNote: z.string().nullable().optional(),
  }),
});

export type DailyActivityResponse = z.infer<typeof DailyActivityResponseSchema>;

export const LogCardioResponseSchema = z.object({
  session: CardioSessionItemSchema,
  dedupStatus: z.string(),
  overlapWarning: z.string().nullable().optional(),
  usedReferenceWeightFallback: z.boolean().optional(),
});

export const ActivitySummaryResponseSchema = z.object({
  range: z.enum(['7d', '30d']),
  daysLogged: z.number(),
  hasSufficientData: z.boolean(),
  isCalorieEstimate: z.boolean(),
  averages: z
    .object({
      steps: z.number(),
      activeMinutes: z.number(),
      activeKcal: z.number(),
    })
    .nullable(),
  dailySeries: z.array(
    z.object({
      date: z.string(),
      steps: z.number(),
      activeMinutes: z.number(),
      estimatedActiveKcal: z.number(),
    }),
  ),
});

export type ActivitySummaryResponse = z.infer<typeof ActivitySummaryResponseSchema>;

export const WeightTrendPointSchema = z.object({
  id: z.string(),
  date: z.string(),
  loggedAt: z.string(),
  weightKg: z.number(),
  rolling7dAvgKg: z.number(),
  source: ActivitySourceSchema,
  note: z.string().nullable().optional(),
});

export const WeightTrendResponseSchema = z.object({
  range: z.string(),
  unit: z.literal('kg'),
  count: z.number(),
  hasSufficientTrendData: z.boolean(),
  trendStatus: z.enum(['READY', 'INSUFFICIENT_DATA']),
  latestWeightKg: z.number().nullable(),
  rolling7dAvgKg: z.number().nullable(),
  previous7dAvgKg: z.number().nullable(),
  weeklyRateKg: z.number().nullable(),
  totalDeltaKg: z.number().nullable(),
  message: z.string().nullable().optional(),
  series: z.array(WeightTrendPointSchema),
  goalComparison: z
    .object({
      goalType: TransformationGoalTypeSchema,
      targetRateKgPerWeek: z.number(),
    })
    .nullable()
    .optional(),
});

export type WeightTrendResponse = z.infer<typeof WeightTrendResponseSchema>;

export const MeasurementDeltasSchema = z.object({
  waistCm: z.number().nullable(),
  chestCm: z.number().nullable(),
  shouldersCm: z.number().nullable(),
  armsCm: z.number().nullable(),
  thighsCm: z.number().nullable(),
  hipsCm: z.number().nullable(),
  neckCm: z.number().nullable(),
  estimatedBodyFatPct: z.number().nullable(),
});

export const MeasurementsProgressResponseSchema = z.object({
  count: z.number(),
  hasSufficientData: z.boolean(),
  message: z.string().nullable().optional(),
  latest: BodyMeasurementSchema.nullable(),
  baseline: BodyMeasurementSchema.nullable(),
  deltasFromPrevious: MeasurementDeltasSchema.nullable(),
  deltasFromBaseline: MeasurementDeltasSchema.nullable(),
  items: z.array(
    BodyMeasurementSchema.extend({
      disclaimer: z.string().nullable().optional(),
    }),
  ),
});

export type MeasurementsProgressResponse = z.infer<
  typeof MeasurementsProgressResponseSchema
>;

export const ProgressPhotoAngleSchema = z.enum(['FRONT', 'SIDE', 'BACK']);
export type ProgressPhotoAngle = z.infer<typeof ProgressPhotoAngleSchema>;

export const ProgressPhotoItemSchema = z.object({
  id: z.string(),
  takenDate: z.string(),
  angle: ProgressPhotoAngleSchema,
  mimeType: z.string(),
  sizeBytes: z.number(),
  exifStripped: z.boolean(),
  lightingNote: z.string().nullable().optional(),
  poseNote: z.string().nullable().optional(),
  isFastedMorning: z.boolean(),
  signedUrl: z.string(),
  expiresAt: z.string(),
});

export type ProgressPhotoItem = z.infer<typeof ProgressPhotoItemSchema>;

export const ProgressPhotosResponseSchema = z.object({
  items: z.array(ProgressPhotoItemSchema),
});

export type ProgressPhotosResponse = z.infer<typeof ProgressPhotosResponseSchema>;

export const UploadProgressPhotoResponseSchema = z.object({
  photo: ProgressPhotoItemSchema,
  strippedBytesCount: z.number(),
});

export const HabitItemSchema = z.object({
  id: z.string().nullable(),
  habitKey: z.string(),
  label: z.string(),
  targetValue: z.number().nullable().optional(),
  actualValue: z.number().nullable().optional(),
  unit: z.string().nullable().optional(),
  completed: z.boolean(),
  completedAt: z.string().nullable().optional(),
  currentStreakDays: z.number(),
  notes: z.string().nullable().optional(),
});

export const DailyHabitsResponseSchema = z.object({
  date: z.string(),
  completedCount: z.number(),
  totalCount: z.number(),
  completionPct: z.number(),
  encouragementMessage: z.string(),
  habits: z.array(HabitItemSchema),
});

export type DailyHabitsResponse = z.infer<typeof DailyHabitsResponseSchema>;

export const HabitSummaryResponseSchema = z.object({
  range: z.enum(['7d', '30d']),
  trackedDays: z.number(),
  hasSufficientData: z.boolean(),
  overallAdherencePct: z.number().nullable(),
  encouragementMessage: z.string(),
});

export const MovementGuidanceEntrySchema = z.object({
  movementPattern: z.string(),
  action: z.enum(['STOP', 'MODIFY', 'PROCEED']),
  affectedRegions: z.array(z.string()),
  guidance: z.string(),
});

export const SleepRecoveryLogItemSchema = z.object({
  id: z.string(),
  date: z.string(),
  sleepHours: z.number(),
  sleepQuality: z.number(),
  sorenessScore: z.number(),
  stressScore: z.number(),
  energyScore: z.number(),
  restingHeartRateBpm: z.number().nullable().optional(),
  painAreas: z.array(z.string()),
  painSeverity: z.number().nullable().optional(),
  sharpPain: z.boolean(),
  readinessScore: z.number(),
  recommendation: z.enum([
    'TRAIN_AS_PLANNED',
    'TRAIN_LIGHT',
    'ACTIVE_RECOVERY',
    'REST_DAY',
  ]),
  movementGuidance: z.array(MovementGuidanceEntrySchema),
  requiresMedicalAttention: z.boolean(),
  disclaimer: z.string(),
  isClinicalDiagnostic: z.literal(false),
  notes: z.string().nullable().optional(),
});

export type SleepRecoveryLogItem = z.infer<typeof SleepRecoveryLogItemSchema>;

export const DailyRecoveryResponseSchema = z.object({
  date: z.string(),
  sleepTargetHours: z.number(),
  log: SleepRecoveryLogItemSchema.nullable(),
  disclaimer: z.string(),
  isClinicalDiagnostic: z.literal(false),
});

export type DailyRecoveryResponse = z.infer<typeof DailyRecoveryResponseSchema>;

export const RecoveryLogsHistoryResponseSchema = z.object({
  range: z.enum(['7d', '30d']),
  daysLogged: z.number(),
  hasSufficientData: z.boolean(),
  avgReadinessScore: z.number().nullable(),
  avgSleepHours: z.number().nullable(),
  activeInjuryWarning: SleepRecoveryLogItemSchema.nullable(),
  logs: z.array(SleepRecoveryLogItemSchema),
  disclaimer: z.string(),
  isClinicalDiagnostic: z.literal(false),
});

export type RecoveryLogsHistoryResponse = z.infer<
  typeof RecoveryLogsHistoryResponseSchema
>;

// ========================
// Phase 5 Contracts
// ========================

export const TransformationStatusSchema = z.enum([
  'ON_TRACK',
  'PLATEAU',
  'TOO_FAST_LOSS',
  'TOO_FAST_GAIN',
  'INSUFFICIENT_DATA',
]);
export type TransformationStatus = z.infer<typeof TransformationStatusSchema>;

export const TransformationAssessmentSchema = z.object({
  id: z.string(),
  windowDays: z.number(),
  status: TransformationStatusSchema,
  weighInCount: z.number(),
  observedRateKgPerWeek: z.number().nullable(),
  targetRateKgPerWeek: z.number(),
  calorieAdherencePct: z.number().nullable(),
  workoutCompletionPct: z.number().nullable(),
  avgReadinessScore: z.number().nullable(),
  currentTargetCalories: z.number(),
  recommendedCalorieDelta: z.number(),
  proposedTargetCalories: z.number(),
  proposedProteinG: z.number(),
  proposedCarbsG: z.number(),
  proposedFatG: z.number(),
  safetyFloorApplied: z.boolean(),
  safetyFloorKcal: z.number(),
  rationale: z.string(),
  aiSummary: z.string().nullable().optional(),
  factsUsed: z.record(z.string(), z.unknown()),
  estimates: z.record(z.string(), z.unknown()),
  evaluatedAt: z.string(),
  appliedAt: z.string().nullable().optional(),
  dismissedAt: z.string().nullable().optional(),
});
export type TransformationAssessment = z.infer<
  typeof TransformationAssessmentSchema
>;

export const TransformationSummaryResponseSchema = z.object({
  hasActiveGoal: z.boolean(),
  onboardingCompleted: z.boolean(),
  liveStatus: TransformationStatusSchema,
  hasSufficientData: z.boolean(),
  weighInCount14d: z.number(),
  observedRateKgPerWeek: z.number().nullable(),
  targetRateKgPerWeek: z.number(),
  recommendedCalorieDelta: z.number(),
  safetyFloorKcal: z.number(),
  factsUsed: z.record(z.string(), z.unknown()),
  estimates: z.record(z.string(), z.unknown()),
  rationale: z.string(),
  latestAssessment: TransformationAssessmentSchema.nullable(),
  hasPendingAdjustment: z.boolean(),
});
export type TransformationSummaryResponse = z.infer<
  typeof TransformationSummaryResponseSchema
>;

export const MealPlanSlotSchema = z.object({
  id: z.string(),
  slotType: z.string(),
  title: z.string(),
  cuisine: z.string().nullable().optional(),
  ingredients: z.array(
    z.object({
      name: z.string(),
      quantity: z.number(),
      unit: z.string(),
      category: z.string().optional(),
    }),
  ),
  calories: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
  prepMinutes: z.number().nullable().optional(),
  instructions: z.string().nullable().optional(),
  isSubstituted: z.boolean(),
  substitutionNote: z.string().nullable().optional(),
});
export type MealPlanSlot = z.infer<typeof MealPlanSlotSchema>;

export const MealPlanDaySchema = z.object({
  id: z.string(),
  dayNumber: z.number(),
  date: z.string(),
  totalCalories: z.number(),
  totalProteinG: z.number(),
  totalCarbsG: z.number(),
  totalFatG: z.number(),
  slots: z.array(MealPlanSlotSchema),
});

export const GroceryListItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  quantity: z.number(),
  unit: z.string(),
  isChecked: z.boolean(),
});
export type GroceryListItem = z.infer<typeof GroceryListItemSchema>;

export const MealPlanSchema = z.object({
  id: z.string(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  targetCalories: z.number(),
  targetProteinG: z.number(),
  targetCarbsG: z.number(),
  targetFatG: z.number(),
  cuisinePreference: z.string().nullable().optional(),
  maxCookingMinutes: z.number(),
  dailyBudget: z.number().nullable().optional(),
  currency: z.string().nullable().optional(),
  dietaryRestrictions: z.array(z.string()),
  allergiesExcluded: z.array(z.string()),
  days: z.array(MealPlanDaySchema),
  groceryItems: z.array(GroceryListItemSchema),
});
export type MealPlan = z.infer<typeof MealPlanSchema>;

export const CurrentMealPlanResponseSchema = z.object({
  plan: MealPlanSchema.nullable(),
  grocerySummary: z.object({
    totalItems: z.number(),
    checkedItems: z.number(),
  }),
});
export type CurrentMealPlanResponse = z.infer<
  typeof CurrentMealPlanResponseSchema
>;

export const CoachCitationSchema = z.object({
  source: z.string(),
  summary: z.string(),
  dateRange: z.string().optional(),
});

export const CoachMessageSchema = z.object({
  id: z.string(),
  role: z.enum(['USER', 'ASSISTANT']),
  content: z.string(),
  structuredMeta: z
    .object({
      actionItems: z.array(z.string()).optional(),
      suggestedFollowUps: z.array(z.string()).optional(),
      contextCitations: z.array(CoachCitationSchema).optional(),
      estimates: z
        .object({
          isClinicalDiagnostic: z.literal(false).optional(),
          safetyDisclaimer: z.string().optional(),
        })
        .optional(),
    })
    .nullable()
    .optional(),
  createdAt: z.string(),
});
export type CoachMessage = z.infer<typeof CoachMessageSchema>;

export const CoachThreadSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  lastMessageAt: z.string(),
  messageCount: z.number(),
  lastPreview: z.string().nullable(),
  createdAt: z.string(),
});
export type CoachThreadSummary = z.infer<typeof CoachThreadSummarySchema>;

export const WorkoutAssistResponseSchema = z.object({
  mode: z.string(),
  headline: z.string(),
  guidance: z.string(),
  recommendedSwap: z.string(),
  adjustedSets: z.number(),
  adjustedRepRange: z.string(),
  restSeconds: z.number(),
  formCues: z.array(z.string()),
  recoveryCautionApplied: z.boolean(),
  isClinicalDiagnostic: z.literal(false),
  safetyDisclaimer: z.string(),
});
export type WorkoutAssistResponse = z.infer<typeof WorkoutAssistResponseSchema>;

export const WeeklyReportFactsUsedSchema = z.object({
  weekStartDate: z.string().optional(),
  weekEndDate: z.string().optional(),
  weighInCount: z.number().optional().default(0),
  weightStartKg: z.number().nullable().optional(),
  weightEndKg: z.number().nullable().optional(),
  weightDeltaKg: z.number().nullable().optional(),
  nutritionDaysLogged: z.number().optional().default(0),
  avgCalories: z.number().nullable().optional(),
  avgProteinG: z.number().nullable().optional(),
  workoutsCompleted: z.number().optional().default(0),
  totalVolumeKg: z.number().optional().default(0),
  prsAchieved: z.array(z.string()).optional().default([]),
  cardioMinutes: z.number().optional().default(0),
  activityDaysLogged: z.number().optional().default(0),
  avgSteps: z.number().nullable().optional(),
  habitCompletionPct: z.number().nullable().optional(),
  avgReadinessScore: z.number().nullable().optional(),
});

export const WeeklyReportEstimatesSchema = z.object({
  calorieAdherencePct: z.number().nullable().optional(),
  estimatedWorkoutBurnKcal: z.number().optional().default(0),
  estimatedCardioBurnKcal: z.number().optional().default(0),
  isClinicalDiagnostic: z.literal(false).optional().default(false),
});

export const WeeklyReportSchema = z.object({
  id: z.string(),
  weekStartDate: z.string(),
  weekEndDate: z.string(),
  weightStartKg: z.number().nullable(),
  weightEndKg: z.number().nullable(),
  weightDeltaKg: z.number().nullable(),
  avgCalories: z.number().nullable(),
  avgProteinG: z.number().nullable(),
  calorieAdherencePct: z.number().nullable(),
  workoutsCompleted: z.number(),
  cardioMinutes: z.number(),
  avgSteps: z.number().nullable(),
  habitCompletionPct: z.number().nullable(),
  avgReadinessScore: z.number().nullable(),
  transformationStatus: TransformationStatusSchema.nullable(),
  hasSufficientData: z.boolean(),
  executiveSummary: z.string(),
  highlights: z.array(z.string()),
  focusNextWeek: z.array(z.string()),
  factsUsed: WeeklyReportFactsUsedSchema.optional(),
  estimates: WeeklyReportEstimatesSchema.optional(),
  generatedByAi: z.boolean(),
  createdAt: z.string(),
});
export type WeeklyReport = z.infer<typeof WeeklyReportSchema>;

export const WeeklyReportDetailSchema = z.object({
  report: WeeklyReportSchema,
  units: z.object({
    weightUnit: z.enum(['KG', 'LB']),
    displayWeightLabel: z.enum(['kg', 'lb']),
    kgToDisplayFactor: z.number(),
  }),
  factsUsed: WeeklyReportFactsUsedSchema,
  estimates: WeeklyReportEstimatesSchema,
  sections: z.object({
    nutrition: z.object({
      avgCalories: z.number().nullable(),
      targetCalories: z.number().nullable(),
      avgProteinG: z.number().nullable(),
      targetProteinG: z.number().nullable(),
      daysLogged: z.number(),
      calorieAdherencePct: z.number().nullable(),
    }),
    training: z.object({
      workoutsCompleted: z.number(),
      totalVolumeKg: z.number(),
      cardioMinutes: z.number(),
      prsAchieved: z.array(z.string()),
    }),
    recovery: z.object({
      avgSteps: z.number().nullable(),
      activityDaysLogged: z.number(),
      habitCompletionPct: z.number().nullable(),
      avgReadinessScore: z.number().nullable(),
    }),
  }),
  series: z.object({
    weights: z.array(z.object({ date: z.string(), weightKg: z.number() })),
    steps: z.array(
      z.object({ date: z.string(), steps: z.number(), activeMinutes: z.number() }),
    ),
    calories: z.array(
      z.object({ date: z.string(), calories: z.number(), protein: z.number() }),
    ),
    readiness: z.array(
      z.object({
        date: z.string(),
        readinessScore: z.number(),
        sleepHours: z.number().nullable().optional(),
      }),
    ),
  }),
  epistemicLabels: z
    .object({
      measuredLogsLabel: z.string(),
      algorithmicEstimatesLabel: z.string(),
      clinicalDisclaimer: z.string(),
    })
    .optional(),
  disclaimer: z.string(),
});
export type WeeklyReportDetail = z.infer<typeof WeeklyReportDetailSchema>;

// =========================================================================
// Phase 6: Multimodal Food Recognition, Voice Log, Barcode, Web Push & Wearables
// =========================================================================

export const DetectedMealFoodSchema = z.object({
  name: z.string(),
  estimatedQuantity: z.number(),
  unit: z.string(),
  calories: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
  confidence: z.number(),
  catalogItemId: z.string().nullable().optional().default(null),
  catalogMatched: z.boolean().optional(),
  atwaterExpectedKcal: z.number().optional(),
  atwaterConsistent: z.boolean().optional(),
  matchSource: z.enum(['CATALOG', 'AI_ESTIMATE']).optional(),
  grams: z.number().optional(),
  allergenWarnings: z.array(z.string()).optional().default([]),
});
export type DetectedMealFood = z.infer<typeof DetectedMealFoodSchema>;

export const MealPhotoAnalysisResponseSchema = z.object({
  mealName: z.string(),
  mealType: z.string(),
  foods: z.array(DetectedMealFoodSchema),
  totalCalories: z.number(),
  totalProtein: z.number(),
  totalCarbs: z.number(),
  totalFat: z.number(),
  confidence: z.number(),
  assumptions: z.array(z.string()).optional().default([]),
  notes: z.string().optional(),
  isEstimate: z.boolean().optional().default(true),
  exifStripped: z.boolean().optional().default(false),
  allergenWarnings: z.array(z.string()).optional().default([]),
  verificationWarnings: z.array(z.string()).optional(),
  atwaterVerified: z.boolean().optional(),
  catalogMatchedCount: z.number().optional(),
  isMockFallback: z.boolean().optional(),
  modelName: z.string().optional(),
  disclaimer: z.string().optional(),
});
export type MealPhotoAnalysisResponse = z.infer<
  typeof MealPhotoAnalysisResponseSchema
>;

export const VoiceMealParseResponseSchema = z.object({
  transcript: z.string(),
  mealName: z.string(),
  mealType: z.string(),
  foods: z.array(DetectedMealFoodSchema),
  totalCalories: z.number(),
  totalProtein: z.number(),
  totalCarbs: z.number(),
  totalFat: z.number(),
  confidence: z.number(),
  assumptions: z.array(z.string()).optional().default([]),
  allergenWarnings: z.array(z.string()).optional().default([]),
  isEstimate: z.boolean().optional().default(true),
  disclaimer: z.string().optional(),
});
export type VoiceMealParseResponse = z.infer<
  typeof VoiceMealParseResponseSchema
>;

export const BarcodeLookupResponseSchema = z.object({
  matched: z.boolean(),
  barcode: z.string(),
  item: FoodCatalogItemSchema,
  profileWarnings: z.array(z.string()).optional().default([]),
  hasProfileConflict: z.boolean().optional().default(false),
});
export type BarcodeLookupResponse = z.infer<typeof BarcodeLookupResponseSchema>;

export const VapidPublicKeyResponseSchema = z.object({
  configured: z.boolean(),
  isPushConfigured: z.boolean().optional().default(false),
  publicKey: z.string().nullable(),
});
export type VapidPublicKeyResponse = z.infer<typeof VapidPublicKeyResponseSchema>;

export const SleepAlarmToneSchema = z.enum([
  'GENTLE_CHIME',
  'SOFT_BELL',
  'VIBRATE_ONLY',
]);
export type SleepAlarmTone = z.infer<typeof SleepAlarmToneSchema>;

export const NotificationPreferenceSchema = z.object({
  id: z.string(),
  channel: z.enum(['WEB_PUSH', 'IN_APP']),
  mealReminders: z.boolean(),
  breakfastTime: z.string(),
  lunchTime: z.string(),
  dinnerTime: z.string(),
  hydrationReminders: z.boolean(),
  workoutReminders: z.boolean(),
  workoutReminderTime: z.string(),
  weeklyReportAlert: z.boolean(),
  quietHoursEnabled: z.boolean(),
  quietHoursStart: z.string(),
  quietHoursEnd: z.string(),
  timezone: z.string(),
  sleepReminderEnabled: z.boolean().optional(),
  sleepBedtime: z.string().optional(),
  wakeAlarmEnabled: z.boolean().optional(),
  wakeAlarmTime: z.string().optional(),
  sleepAlarmTone: SleepAlarmToneSchema.optional(),
  snoozeMinutes: z.number().optional(),
  vapidConfigured: z.boolean().optional().default(false),
  isPushConfigured: z.boolean().optional().default(false),
  updatedAt: z.string().optional(),
});
export type NotificationPreference = z.infer<
  typeof NotificationPreferenceSchema
>;

export const PushSubscriptionSummarySchema = z.object({
  id: z.string(),
  endpointPreview: z.string(),
  endpointHash: z.string(),
  deviceLabel: z.string().nullable().optional().default(null),
  isActive: z.boolean(),
  lastSentAt: z.string().nullable().optional().default(null),
  createdAt: z.string(),
});
export type PushSubscriptionSummary = z.infer<
  typeof PushSubscriptionSummarySchema
>;

export const TestDispatchResponseSchema = z.object({
  sent: z.boolean(),
  suppressedByQuietHours: z.boolean().optional().default(false),
  isPushConfigured: z.boolean().optional().default(false),
  dispatchedCount: z.number(),
  deactivatedCount: z.number(),
  fallbackUsed: z.boolean(),
  mode: z.string(),
  localTime: z.string().optional(),
  quietHoursWindow: z.string().optional(),
  message: z.string(),
});
export type TestDispatchResponse = z.infer<typeof TestDispatchResponseSchema>;

export const WearableProviderSchema = z.enum([
  'APPLE_HEALTH',
  'HEALTH_CONNECT',
  'GOOGLE_FIT',
  'GARMIN',
  'FITBIT',
  'STRAVA',
]);
export type WearableProvider = z.infer<typeof WearableProviderSchema>;

export const GoogleFitStatusSchema = z.object({
  configured: z.boolean().optional().default(false),
  oauthConfigured: z.boolean().optional().default(false),
  connected: z.boolean(),
  status: z.string().optional().default('DISCONNECTED'),
  deviceLabel: z.string().nullable().optional().default(null),
  scopes: z.array(z.string()).optional().default(['STEPS']),
  hasRefreshToken: z.boolean().optional().default(false),
  tokenExpiresAt: z.string().nullable().optional().default(null),
  lastSyncedAt: z.string().nullable().optional().default(null),
  lastSyncStatus: z.string().nullable().optional().default(null),
});
export type GoogleFitStatus = z.infer<typeof GoogleFitStatusSchema>;

export const GoogleFitSyncResponseSchema = z.object({
  syncLogId: z.string(),
  provider: z.string(),
  format: z.string(),
  status: z.string(),
  counts: z.object({
    received: z.number(),
    imported: z.number(),
    deduped: z.number(),
    overlapped: z.number().optional().default(0),
    failed: z.number(),
  }),
  latestDate: z.string().nullable().optional().default(null),
  latestSteps: z.number().nullable().optional().default(null),
  syncedAt: z.string(),
});
export type GoogleFitSyncResponse = z.infer<typeof GoogleFitSyncResponseSchema>;

export const WearableConnectionStatusSchema = z.enum([
  'CONNECTED',
  'PAUSED',
  'DISCONNECTED',
]);

export const WearableConnectionItemSchema = z.object({
  id: z.string(),
  provider: WearableProviderSchema,
  status: WearableConnectionStatusSchema,
  deviceLabel: z.string().nullable().optional().default(null),
  scopes: z.array(z.string()).optional().default([]),
  lastSyncedAt: z.string().nullable().optional().default(null),
  lastSyncStatus: z.string().nullable().optional().default(null),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type WearableConnectionItem = z.infer<
  typeof WearableConnectionItemSchema
>;

export const WearableProviderCapabilitySchema = z.object({
  provider: WearableProviderSchema,
  label: z.string(),
  nativeBridgeRequired: z.boolean(),
  pwaDisclosure: z.string(),
  supportedStreams: z.array(z.enum(['STEPS', 'CARDIO', 'WEIGHT'])),
});

export const WearableSyncLogSchema = z.object({
  id: z.string(),
  provider: WearableProviderSchema,
  importFormat: z.string(),
  recordsReceived: z.number(),
  importedCount: z.number(),
  dedupedCount: z.number(),
  overlappedCount: z.number(),
  failedCount: z.number(),
  status: z.string(),
  syncedAt: z.string(),
});

export const WearableConnectionsResponseSchema = z.object({
  pwaDisclosure: z.string(),
  providers: z.array(WearableProviderCapabilitySchema),
  connections: z.array(WearableConnectionItemSchema),
  recentSyncLogs: z.array(WearableSyncLogSchema),
});
export type WearableConnectionsResponse = z.infer<
  typeof WearableConnectionsResponseSchema
>;

export const WearableImportResponseSchema = z.object({
  syncLogId: z.string(),
  provider: WearableProviderSchema,
  format: z.string(),
  status: z.string(),
  counts: z.object({
    received: z.number(),
    imported: z.number(),
    deduped: z.number(),
    overlapped: z.number(),
    failed: z.number(),
  }),
  errors: z
    .array(
      z.object({
        stream: z.string(),
        index: z.number(),
        message: z.string(),
      }),
    )
    .optional()
    .default([]),
  syncedAt: z.string(),
});
export type WearableImportResponse = z.infer<
  typeof WearableImportResponseSchema
>;

// =========================================================================
// Phase 7: Admin Console (M15) & Account Privacy Export/Delete (M14)
// =========================================================================

export const AdminOverviewResponseSchema = z.object({
  databaseStatus: z.string(),
  uptimeSeconds: z.number(),
  users: z.object({
    total: z.number(),
    active: z.number(),
    deleted: z.number(),
    pro: z.number(),
    admin: z.number(),
  }),
  catalogs: z.object({
    globalFoods: z.number(),
    customFoods: z.number(),
    globalExercises: z.number(),
    customExercises: z.number(),
  }),
  aiTelemetry: z.object({
    requests24h: z.number(),
    cost24hUsd: z.number(),
    requests30d: z.number(),
    promptTokens30d: z.number(),
    responseTokens30d: z.number(),
    cost30dUsd: z.number(),
  }),
  wearableSyncs7d: z.number(),
  auditLogsTotal: z.number(),
  generatedAt: z.string(),
});
export type AdminOverviewResponse = z.infer<
  typeof AdminOverviewResponseSchema
>;

export const AdminUserRowSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  role: UserRoleSchema,
  planTier: PlanTierSchema,
  isDeleted: z.boolean(),
  deletedAt: z.string().nullable(),
  onboardingCompleted: z.boolean().optional().default(false),
  counts: z
    .object({
      meals: z.number(),
      workoutSessions: z.number(),
      aiUsageLogs: z.number(),
    })
    .optional(),
  createdAt: z.string(),
});
export type AdminUserRow = z.infer<typeof AdminUserRowSchema>;

export const AdminFoodRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  cuisine: z.string(),
  category: z.string(),
  barcode: z.string().nullable().optional().default(null),
  brandName: z.string().nullable().optional().default(null),
  caloriesPer100g: z.number(),
  proteinPer100g: z.number(),
  carbsPer100g: z.number(),
  fatPer100g: z.number(),
  allergens: z.array(z.string()).optional().default([]),
  dietaryTags: z.array(z.string()).optional().default([]),
  isVerified: z.boolean(),
  isCustom: z.boolean().optional().default(false),
  createdAt: z.string().optional(),
});
export type AdminFoodRow = z.infer<typeof AdminFoodRowSchema>;

export const AdminExerciseRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  primaryMuscle: z.string(),
  secondaryMuscles: z.array(z.string()).optional().default([]),
  equipment: z.string(),
  movementPattern: z.string(),
  difficulty: z.string(),
  environment: z.array(z.string()).optional().default([]),
  isCompound: z.boolean(),
  isVerified: z.boolean(),
  isCustom: z.boolean().optional().default(false),
  createdAt: z.string().optional(),
});
export type AdminExerciseRow = z.infer<typeof AdminExerciseRowSchema>;

export const AdminAiUsageResponseSchema = z.object({
  windowDays: z.number(),
  totals: z.object({
    requests: z.number(),
    promptTokens: z.number(),
    responseTokens: z.number(),
    estimatedCostUsd: z.number(),
  }),
  byFeature: z.array(
    z.object({
      featureType: z.string(),
      requests: z.number(),
      promptTokens: z.number(),
      responseTokens: z.number(),
      estimatedCostUsd: z.number(),
      avgDurationMs: z.number(),
    }),
  ),
  topConsumers: z.array(
    z.object({
      userId: z.string(),
      maskedEmail: z.string(),
      planTier: z.string(),
      requests: z.number(),
      totalTokens: z.number(),
      estimatedCostUsd: z.number(),
    }),
  ),
});
export type AdminAiUsageResponse = z.infer<typeof AdminAiUsageResponseSchema>;

export const AdminAuditLogRowSchema = z.object({
  id: z.string(),
  actorUserId: z.string(),
  actorEmail: z.string(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  summary: z.string(),
  createdAt: z.string(),
});
export type AdminAuditLogRow = z.infer<typeof AdminAuditLogRowSchema>;
