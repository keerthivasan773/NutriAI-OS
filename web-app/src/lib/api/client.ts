import { z } from 'zod';
import {
  ActivitySummaryResponseSchema,
  AiStatusSchema,
  CurrentWorkoutPlanResponseSchema,
  CustomRecipeSchema,
  DailyActivityResponseSchema,
  DailyHabitsResponseSchema,
  DailyNutritionResponseSchema,
  DailyRecoveryResponseSchema,
  ExerciseCatalogItemSchema,
  ExerciseCatalogResponseSchema,
  ExerciseHistoryResponseSchema,
  FoodCatalogItemSchema,
  FoodSearchResponseSchema,
  FoodSubstitutesResponseSchema,
  HabitSummaryResponseSchema,
  LogCardioResponseSchema,
  MealResponseSchema,
  MeasurementsProgressResponseSchema,
  NutritionAnalyticsResponseSchema,
  NutritionGoalSummarySchema,
  OnboardingResponseSchema,
  OverloadSuggestionsResponseSchema,
  PersonalRecordsResponseSchema,
  ProgressPhotosResponseSchema,
  RecoveryLogsHistoryResponseSchema,
  SessionResponseSchema,
  SleepRecoveryLogItemSchema,
  ToggleFavoriteResponseSchema,
  UploadProgressPhotoResponseSchema,
  UserGoalsResponseSchema,
  UserProfileResponseSchema,
  WeightTrendResponseSchema,
  WorkoutCoachRecommendationSchema,
  WorkoutHistoryResponseSchema,
  WorkoutPlanSchema,
  WorkoutSessionSchema,
  type ActivitySource,
  type ActivitySummaryResponse,
  type AiStatus,
  type BodyFatEstimationMethod,
  type CardioActivityType,
  type CardioIntensity,
  type CreateCustomExercisePayload,
  type CreateCustomFoodPayload,
  type CreateCustomRecipePayload,
  type CurrentWorkoutPlanResponse,
  type CustomRecipe,
  type DailyActivityResponse,
  type DailyHabitsResponse,
  type DailyNutritionResponse,
  type DailyRecoveryResponse,
  type ExerciseCatalogItem,
  type ExerciseCatalogResponse,
  type ExerciseHistoryResponse,
  type ExerciseMovementPattern,
  type ExperienceLevel,
  type FoodCatalogItem,
  type FoodCuisine,
  type FoodSearchResponse,
  type FoodSubstitutesResponse,
  type LogMealPayload,
  type MealResponse,
  type MeasurementsProgressResponse,
  type NutritionAnalyticsResponse,
  type NutritionGoalSummary,
  type OnboardingPayload,
  type OnboardingResponse,
  type OverloadSuggestionsResponse,
  type PersonalRecordsResponse,
  type ProgressPhotoAngle,
  type ProgressPhotosResponse,
  type RecoveryLogsHistoryResponse,
  type SessionUser,
  type SleepRecoveryLogItem,
  type ToggleFavoriteResponse,
  type TrainingEnvironment,
  type UpdateGoalsPayload,
  type UpdateNutritionGoalsPayload,
  type UpdateProfilePayload,
  type UserGoalsResponse,
  type UserProfileResponse,
  type WeightTrendResponse,
  type WorkoutCoachRecommendation,
  type WorkoutHistoryResponse,
  type WorkoutPlan,
  type WorkoutSession,
  type WorkoutSplitType,
} from '@/lib/contracts/api';
import { formatLocalDateYYYYMMDD } from '@/lib/utils';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface FoodSearchParams {
  q?: string;
  cuisine?: FoodCuisine;
  dietaryTag?: string;
  favoritesOnly?: boolean;
  recentOnly?: boolean;
  customOnly?: boolean;
  respectProfile?: boolean;
  limit?: number;
  offset?: number;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function unwrapDataEnvelope(raw: unknown): unknown {
  if (
    raw &&
    typeof raw === 'object' &&
    'data' in raw &&
    !('user' in raw) &&
    !('profile' in raw) &&
    !('activeGoal' in raw) &&
    !('items' in raw) &&
    !('meals' in raw)
  ) {
    return (raw as { data: unknown }).data;
  }
  return raw;
}

let cachedSessionExpiresAtMs: number | null = null;
let inFlightSessionRefresh: Promise<boolean> | null = null;

export function resetClientSessionSyncForTests() {
  cachedSessionExpiresAtMs = null;
  inFlightSessionRefresh = null;
}

async function ensureFreshSession(): Promise<boolean> {
  if (inFlightSessionRefresh) {
    return inFlightSessionRefresh;
  }

  inFlightSessionRefresh = (async () => {
    try {
      const res = await fetch('/api/auth/session', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!res.ok) {
        return false;
      }
      const raw = (await res.json().catch(() => null)) as {
        authenticated?: boolean;
        expiresAtMs?: number | null;
      } | null;
      if (raw?.authenticated && typeof raw.expiresAtMs === 'number') {
        cachedSessionExpiresAtMs = raw.expiresAtMs;
        return true;
      }
      if (raw?.authenticated) {
        return true;
      }
      cachedSessionExpiresAtMs = null;
      return false;
    } catch {
      return false;
    } finally {
      inFlightSessionRefresh = null;
    }
  })();

  return inFlightSessionRefresh;
}

async function requestJson<T>(
  url: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
  options?: { unwrapEnvelope?: boolean },
): Promise<T> {
  const isProtectedProxyCall =
    url.startsWith('/api/v1/') && !url.startsWith('/api/v1/auth/');

  if (url === '/api/v1/auth/logout') {
    cachedSessionExpiresAtMs = null;
  } else if (isProtectedProxyCall) {
    if (inFlightSessionRefresh) {
      await inFlightSessionRefresh;
    } else if (
      cachedSessionExpiresAtMs !== null &&
      Date.now() >= cachedSessionExpiresAtMs - 30_000
    ) {
      await ensureFreshSession();
    }
  }

  const isFormData =
    typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const baseHeaders: Record<string, string> = isFormData
    ? {}
    : { 'Content-Type': 'application/json' };

  const executeFetch = () =>
    fetch(url, {
      ...init,
      credentials: 'same-origin',
      headers: {
        ...baseHeaders,
        ...(init?.headers ?? {}),
      },
    });

  let res = await executeFetch();

  if (res.status === 401 && isProtectedProxyCall) {
    const refreshed = await ensureFreshSession();
    if (refreshed) {
      res = await executeFetch();
    }
  }

  const raw = await res.json().catch(() => null);
  if (!res.ok) {
    const errMessage =
      raw?.error?.message ??
      raw?.message ??
      `Request failed with status ${res.status}`;
    const messageText = Array.isArray(errMessage)
      ? errMessage.join(', ')
      : String(errMessage);
    throw new ApiError(messageText, res.status, raw?.error?.code);
  }

  if (url === '/api/auth/session' && raw && typeof raw === 'object') {
    const sessionRaw = raw as {
      authenticated?: unknown;
      expiresAtMs?: unknown;
    };
    if (
      sessionRaw.authenticated === true &&
      typeof sessionRaw.expiresAtMs === 'number'
    ) {
      cachedSessionExpiresAtMs = sessionRaw.expiresAtMs;
    } else if (sessionRaw.authenticated === false) {
      cachedSessionExpiresAtMs = null;
    }
  }

  const payload = options?.unwrapEnvelope ? unwrapDataEnvelope(raw) : raw;
  return schema.parse(payload);
}

const RecipesEnvelopeSchema = z.union([
  z.array(CustomRecipeSchema),
  z.object({ items: z.array(CustomRecipeSchema) }),
  z.object({ recipes: z.array(CustomRecipeSchema) }),
]);

const DeleteResultSchema = z
  .object({ deleted: z.boolean().optional(), id: z.string().optional() })
  .nullable()
  .optional();

export const nutriApi = {
  async getSession(): Promise<{ authenticated: boolean; user: SessionUser | null }> {
    const parsed = await requestJson('/api/auth/session', SessionResponseSchema, {
      method: 'GET',
    });
    return {
      authenticated: parsed.authenticated,
      user: parsed.user ?? null,
    };
  },

  async login(input: { email: string; password: string }) {
    const { AuthLoginOrRegisterResponseSchema } = await import('@/lib/contracts/api');
    return requestJson('/api/auth/login', AuthLoginOrRegisterResponseSchema, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async register(input: { name: string; email: string; password: string }) {
    const { AuthLoginOrRegisterResponseSchema } = await import('@/lib/contracts/api');
    return requestJson('/api/auth/register', AuthLoginOrRegisterResponseSchema, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async getActiveAuthChallenge() {
    const { AuthChallengeInfoSchema } = await import('@/lib/contracts/api');
    return requestJson('/api/auth/challenge', AuthChallengeInfoSchema, {
      method: 'GET',
    });
  },

  async verifyAuthChallenge(code: string) {
    const { VerifyChallengeResponseSchema } = await import('@/lib/contracts/api');
    return requestJson('/api/auth/verify', VerifyChallengeResponseSchema, {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },

  async resendAuthChallenge() {
    const { ResendChallengeResponseSchema } = await import('@/lib/contracts/api');
    return requestJson('/api/auth/resend', ResendChallengeResponseSchema, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async logoutAll() {
    return requestJson(
      '/api/auth/logout-all',
      z.object({ loggedOutAll: z.boolean(), authenticated: z.boolean() }),
      { method: 'POST', body: JSON.stringify({}) },
    );
  },

  async getGoogleAuthStatus() {
    const { GoogleAuthStatusSchema } = await import('@/lib/contracts/api');
    return requestJson('/api/auth/google/status', GoogleAuthStatusSchema, {
      method: 'GET',
    });
  },

  async logout() {
    return requestJson('/api/auth/logout', z.object({ authenticated: z.boolean() }), {
      method: 'POST',
    });
  },

  async getUserProfile(): Promise<UserProfileResponse> {
    return requestJson(
      '/api/v1/users/me/profile',
      UserProfileResponseSchema,
      { method: 'GET' },
      { unwrapEnvelope: true },
    );
  },

  async updateUserProfile(
    input: UpdateProfilePayload,
  ): Promise<UserProfileResponse> {
    return requestJson(
      '/api/v1/users/me/profile',
      UserProfileResponseSchema,
      {
        method: 'PUT',
        body: JSON.stringify(input),
      },
      { unwrapEnvelope: true },
    );
  },

  async completeOnboarding(
    input: OnboardingPayload,
    idempotencyKey: string = createIdempotencyKey(),
  ): Promise<OnboardingResponse> {
    return requestJson(
      '/api/v1/users/me/onboarding',
      OnboardingResponseSchema,
      {
        method: 'POST',
        headers: { 'x-idempotency-key': idempotencyKey },
        body: JSON.stringify(input),
      },
      { unwrapEnvelope: true },
    );
  },

  async getUserGoals(): Promise<UserGoalsResponse> {
    return requestJson(
      '/api/v1/users/me/goals',
      UserGoalsResponseSchema,
      { method: 'GET' },
      { unwrapEnvelope: true },
    );
  },

  async updateUserGoals(
    input: UpdateGoalsPayload,
  ): Promise<UserGoalsResponse> {
    return requestJson(
      '/api/v1/users/me/goals',
      UserGoalsResponseSchema,
      {
        method: 'PUT',
        body: JSON.stringify(input),
      },
      { unwrapEnvelope: true },
    );
  },

  async getDailyNutrition(
    date: string = formatLocalDateYYYYMMDD(),
  ): Promise<DailyNutritionResponse> {
    return requestJson(
      `/api/v1/nutrition/daily?date=${encodeURIComponent(date)}`,
      DailyNutritionResponseSchema,
    );
  },

  async logWater(
    amountMl: number = 250,
    timestamp: string = new Date().toISOString(),
  ): Promise<void> {
    const idempotencyKey = createIdempotencyKey();
    await requestJson(
      '/api/v1/nutrition/water',
      z.object({ amount: z.number(), unit: z.string(), timestamp: z.string() }),
      {
        method: 'POST',
        headers: { 'x-idempotency-key': idempotencyKey },
        body: JSON.stringify({
          amount: amountMl,
          unit: 'ml',
          timestamp,
        }),
      },
    );
  },

  async logQuickMeal(input: {
    mealType: string;
    name: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    servingSize: number;
    servingUnit: string;
    timestamp?: string;
  }): Promise<void> {
    const idempotencyKey = createIdempotencyKey();
    await requestJson('/api/v1/nutrition/meals', z.unknown(), {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: JSON.stringify({
        mealType: input.mealType,
        timestamp: input.timestamp ?? new Date().toISOString(),
        foods: [
          {
            name: input.name,
            calories: input.calories,
            protein: input.protein,
            carbs: input.carbs,
            fat: input.fat,
            servingSize: input.servingSize,
            servingUnit: input.servingUnit,
          },
        ],
      }),
    });
  },

  async logMeal(
    input: LogMealPayload,
    idempotencyKey: string = createIdempotencyKey(),
  ): Promise<MealResponse> {
    return requestJson('/api/v1/nutrition/meals', MealResponseSchema, {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: JSON.stringify(input),
    });
  },

  async deleteMeal(mealId: string): Promise<{ deleted: boolean }> {
    await requestJson(
      `/api/v1/nutrition/meals/${encodeURIComponent(mealId)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
    return { deleted: true };
  },

  async getNutritionAnalytics(
    range: '7d' | '30d' = '7d',
  ): Promise<NutritionAnalyticsResponse> {
    return requestJson(
      `/api/v1/nutrition/analytics?range=${encodeURIComponent(range)}`,
      NutritionAnalyticsResponseSchema,
    );
  },

  async updateNutritionGoals(
    input: UpdateNutritionGoalsPayload,
  ): Promise<NutritionGoalSummary> {
    return requestJson(
      '/api/v1/nutrition/goals',
      NutritionGoalSummarySchema,
      {
        method: 'PUT',
        body: JSON.stringify(input),
      },
      { unwrapEnvelope: true },
    );
  },

  async searchFoods(params: FoodSearchParams = {}): Promise<FoodSearchResponse> {
    const sp = new URLSearchParams();
    if (params.q && params.q.trim().length > 0) sp.set('q', params.q.trim().slice(0, 80));
    if (params.cuisine) sp.set('cuisine', params.cuisine);
    if (params.dietaryTag) sp.set('dietaryTag', params.dietaryTag);
    if (params.favoritesOnly) sp.set('favoritesOnly', 'true');
    if (params.recentOnly) sp.set('recentOnly', 'true');
    if (params.customOnly) sp.set('customOnly', 'true');
    if (params.respectProfile !== undefined) {
      sp.set('respectProfile', String(params.respectProfile));
    }
    if (params.limit !== undefined) sp.set('limit', String(params.limit));
    if (params.offset !== undefined) sp.set('offset', String(params.offset));

    const qs = sp.toString();
    return requestJson(
      `/api/v1/foods/search${qs ? `?${qs}` : ''}`,
      FoodSearchResponseSchema,
      { method: 'GET' },
    );
  },

  async createCustomFood(
    input: CreateCustomFoodPayload,
    idempotencyKey: string = createIdempotencyKey(),
  ): Promise<FoodCatalogItem> {
    return requestJson('/api/v1/foods/custom', FoodCatalogItemSchema, {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: JSON.stringify(input),
    });
  },

  async deleteCustomFood(id: string): Promise<{ deleted: boolean }> {
    await requestJson(
      `/api/v1/foods/custom/${encodeURIComponent(id)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
    return { deleted: true };
  },

  async toggleFavoriteFood(
    foodItemId: string,
    isFavorite?: boolean,
    idempotencyKey: string = createIdempotencyKey(),
  ): Promise<ToggleFavoriteResponse> {
    return requestJson(
      `/api/v1/foods/favorites/${encodeURIComponent(foodItemId)}`,
      ToggleFavoriteResponseSchema,
      {
        method: 'POST',
        headers: { 'x-idempotency-key': idempotencyKey },
        body: JSON.stringify(
          isFavorite === undefined ? {} : { isFavorite },
        ),
      },
    );
  },

  async getRecipes(): Promise<CustomRecipe[]> {
    const parsed = await requestJson('/api/v1/foods/recipes', RecipesEnvelopeSchema, {
      method: 'GET',
    });
    if (Array.isArray(parsed)) {
      return parsed;
    }
    if ('items' in parsed) {
      return parsed.items;
    }
    return parsed.recipes;
  },

  async createRecipe(
    input: CreateCustomRecipePayload,
    idempotencyKey: string = createIdempotencyKey(),
  ): Promise<CustomRecipe> {
    return requestJson('/api/v1/foods/recipes', CustomRecipeSchema, {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: JSON.stringify(input),
    });
  },

  async deleteRecipe(recipeId: string): Promise<{ deleted: boolean }> {
    await requestJson(
      `/api/v1/foods/recipes/${encodeURIComponent(recipeId)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
    return { deleted: true };
  },

  async getFoodSubstitutes(
    foodItemId: string,
    targetGrams?: number,
  ): Promise<FoodSubstitutesResponse> {
    const qs =
      targetGrams && Number.isFinite(targetGrams) && targetGrams > 0
        ? `?grams=${encodeURIComponent(String(Math.round(targetGrams)))}`
        : '';
    return requestJson(
      `/api/v1/foods/${encodeURIComponent(foodItemId)}/substitutes${qs}`,
      FoodSubstitutesResponseSchema,
      { method: 'GET' },
    );
  },

  async getDailyWorkout(
    date: string = formatLocalDateYYYYMMDD(),
  ): Promise<WorkoutSession | null> {
    try {
      return await requestJson(
        `/api/v1/workouts/daily?date=${encodeURIComponent(date)}`,
        WorkoutSessionSchema,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        return null;
      }
      throw err;
    }
  },

  async getWorkoutHistory(limit = 10, offset = 0): Promise<WorkoutHistoryResponse> {
    return requestJson(
      `/api/v1/workouts/history?limit=${limit}&offset=${offset}`,
      WorkoutHistoryResponseSchema,
    );
  },

  async searchExerciseCatalog(
    params: {
      q?: string;
      muscleGroup?: string;
      equipment?: string;
      movementPattern?: ExerciseMovementPattern;
      environment?: TrainingEnvironment;
      difficulty?: ExperienceLevel;
      scope?: 'ALL' | 'SYSTEM' | 'CUSTOM';
      limit?: number;
      offset?: number;
    } = {},
  ): Promise<ExerciseCatalogResponse> {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.muscleGroup) qs.set('muscleGroup', params.muscleGroup);
    if (params.equipment) qs.set('equipment', params.equipment);
    if (params.movementPattern) qs.set('movementPattern', params.movementPattern);
    if (params.environment) qs.set('environment', params.environment);
    if (params.difficulty) qs.set('difficulty', params.difficulty);
    if (params.scope) qs.set('scope', params.scope);
    if (params.limit !== undefined) qs.set('limit', String(params.limit));
    if (params.offset !== undefined) qs.set('offset', String(params.offset));
    const queryStr = qs.toString();
    return requestJson(
      `/api/v1/exercises/catalog${queryStr ? `?${queryStr}` : ''}`,
      ExerciseCatalogResponseSchema,
    );
  },

  async createCustomExercise(
    input: CreateCustomExercisePayload,
    idempotencyKey = createIdempotencyKey(),
  ): Promise<ExerciseCatalogItem> {
    return requestJson('/api/v1/exercises/custom', ExerciseCatalogItemSchema, {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: JSON.stringify(input),
    });
  },

  async deleteCustomExercise(exerciseId: string): Promise<{ deleted: boolean }> {
    await requestJson(
      `/api/v1/exercises/${encodeURIComponent(exerciseId)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
    return { deleted: true };
  },

  async getCurrentWorkoutPlan(): Promise<CurrentWorkoutPlanResponse> {
    return requestJson(
      '/api/v1/workouts/plans/current',
      CurrentWorkoutPlanResponseSchema,
    );
  },

  async generateWorkoutPlan(
    input: {
      splitType: WorkoutSplitType;
      daysPerWeek: number;
      environment?: TrainingEnvironment;
      experienceLevel?: ExperienceLevel;
      availableEquipment?: string[];
      name?: string;
      activate?: boolean;
      customDays?: Array<{
        dayNumber?: number;
        name: string;
        targetMovementPatterns?: string[];
        exerciseCatalogIds?: string[];
      }>;
    },
    idempotencyKey = createIdempotencyKey(),
  ): Promise<WorkoutPlan> {
    return requestJson('/api/v1/workouts/plans/generate', WorkoutPlanSchema, {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: JSON.stringify(input),
    });
  },

  async activateWorkoutPlan(planId: string): Promise<WorkoutPlan> {
    return requestJson(
      `/api/v1/workouts/plans/${encodeURIComponent(planId)}/activate`,
      WorkoutPlanSchema,
      { method: 'PATCH' },
    );
  },

  async startWorkoutSession(
    input: {
      planDayId?: string;
      name?: string;
      date?: string;
      weightUnit?: 'KG' | 'LB';
      exercises?: Array<{
        catalogItemId?: string;
        name: string;
        muscleGroup: string;
        equipment: string;
        movementPattern: string;
        restSeconds?: number;
        notes?: string;
        sets: Array<{
          setNumber: number;
          reps: number;
          weight: number;
          rpe?: number;
          isCompleted?: boolean;
        }>;
      }>;
    },
    idempotencyKey = createIdempotencyKey(),
  ): Promise<WorkoutSession> {
    return requestJson('/api/v1/workouts/sessions/start', WorkoutSessionSchema, {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: JSON.stringify(input),
    });
  },

  async updateWorkoutSession(
    sessionId: string,
    input: {
      name?: string;
      duration?: number;
      notes?: string;
      weightUnit?: 'KG' | 'LB';
      exercises: Array<{
        catalogItemId?: string;
        name: string;
        muscleGroup: string;
        equipment: string;
        movementPattern: string;
        restSeconds?: number;
        notes?: string;
        sets: Array<{
          setNumber: number;
          reps: number;
          weight: number;
          rpe?: number;
          isCompleted?: boolean;
        }>;
      }>;
    },
    idempotencyKey = createIdempotencyKey(),
  ): Promise<WorkoutSession> {
    return requestJson(
      `/api/v1/workouts/session/${encodeURIComponent(sessionId)}`,
      WorkoutSessionSchema,
      {
        method: 'PATCH',
        headers: { 'x-idempotency-key': idempotencyKey },
        body: JSON.stringify(input),
      },
    );
  },

  async logWorkout(
    input: {
      name: string;
      date: string;
      planDayId?: string;
      duration: number;
      caloriesBurned?: number;
      weightUnit?: 'KG' | 'LB';
      notes?: string;
      exercises: Array<{
        catalogItemId?: string;
        name: string;
        muscleGroup: string;
        equipment: string;
        movementPattern: string;
        restSeconds?: number;
        notes?: string;
        sets: Array<{
          setNumber: number;
          reps: number;
          weight: number;
          rpe?: number;
          isCompleted?: boolean;
        }>;
      }>;
    },
    idempotencyKey = createIdempotencyKey(),
  ): Promise<WorkoutSession> {
    return requestJson('/api/v1/workouts/log', WorkoutSessionSchema, {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: JSON.stringify(input),
    });
  },

  async completeWorkoutSession(
    sessionId: string,
    input: { durationMinutes?: number; notes?: string } = {},
    idempotencyKey = createIdempotencyKey(),
  ): Promise<WorkoutSession> {
    return requestJson(
      `/api/v1/workouts/${encodeURIComponent(sessionId)}/complete`,
      WorkoutSessionSchema,
      {
        method: 'POST',
        headers: { 'x-idempotency-key': idempotencyKey },
        body: JSON.stringify(input),
      },
    );
  },

  async deleteWorkoutSession(sessionId: string): Promise<{ deleted: boolean }> {
    await requestJson(
      `/api/v1/workouts/${encodeURIComponent(sessionId)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
    return { deleted: true };
  },

  async getOverloadSuggestions(
    params: { planDayId?: string; exerciseNames?: string[] } = {},
  ): Promise<OverloadSuggestionsResponse> {
    const qs = new URLSearchParams();
    if (params.planDayId) qs.set('planDayId', params.planDayId);
    if (params.exerciseNames && params.exerciseNames.length > 0) {
      qs.set('exerciseNames', params.exerciseNames.join(','));
    }
    const queryStr = qs.toString();
    return requestJson(
      `/api/v1/workouts/overload-suggestions${queryStr ? `?${queryStr}` : ''}`,
      OverloadSuggestionsResponseSchema,
    );
  },

  async getPersonalRecords(exerciseName?: string): Promise<PersonalRecordsResponse> {
    const qs = exerciseName
      ? `?exerciseName=${encodeURIComponent(exerciseName)}`
      : '';
    return requestJson(
      `/api/v1/workouts/prs${qs}`,
      PersonalRecordsResponseSchema,
    );
  },

  async getExerciseHistory(
    name: string,
    limit = 20,
  ): Promise<ExerciseHistoryResponse> {
    return requestJson(
      `/api/v1/workouts/exercises/history?name=${encodeURIComponent(name)}&limit=${limit}`,
      ExerciseHistoryResponseSchema,
    );
  },

  async getAiStatus(): Promise<AiStatus> {
    return requestJson('/api/v1/ai/status', AiStatusSchema);
  },

  async generateWorkoutCoach(input: {
    focus?: string;
    durationMinutes?: number;
    availableEquipment?: string[];
    notes?: string;
  }): Promise<WorkoutCoachRecommendation> {
    return requestJson(
      '/api/v1/ai/workout/coach',
      WorkoutCoachRecommendationSchema,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },

  async getDailyActivity(
    date: string = formatLocalDateYYYYMMDD(),
  ): Promise<DailyActivityResponse> {
    return requestJson(
      `/api/v1/activity/daily?date=${encodeURIComponent(date)}`,
      DailyActivityResponseSchema,
    );
  },

  async upsertDailyActivity(input: {
    date: string;
    steps: number;
    activeMinutes?: number;
    distanceKm?: number;
    stepGoal?: number;
    includesCardioBurn?: boolean;
    source?: ActivitySource;
    externalHash?: string;
    notes?: string;
  }): Promise<DailyActivityResponse> {
    return requestJson('/api/v1/activity/daily', DailyActivityResponseSchema, {
      method: 'PUT',
      headers: { 'x-idempotency-key': createIdempotencyKey() },
      body: JSON.stringify(input),
    });
  },

  async getActivitySummary(
    range: '7d' | '30d' = '7d',
  ): Promise<ActivitySummaryResponse> {
    return requestJson(
      `/api/v1/activity/summary?range=${range}`,
      ActivitySummaryResponseSchema,
    );
  },

  async logCardioSession(input: {
    activityType: CardioActivityType;
    intensity?: CardioIntensity;
    startedAt: string;
    endedAt: string;
    distanceKm?: number;
    avgHeartRateBpm?: number;
    source?: ActivitySource;
    externalHash?: string;
    allowOverlapOverride?: boolean;
    notes?: string;
  }) {
    return requestJson('/api/v1/activity/cardio', LogCardioResponseSchema, {
      method: 'POST',
      headers: { 'x-idempotency-key': createIdempotencyKey() },
      body: JSON.stringify(input),
    });
  },

  async deleteCardioSession(sessionId: string): Promise<{ deleted: boolean }> {
    await requestJson(
      `/api/v1/activity/cardio/${encodeURIComponent(sessionId)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
    return { deleted: true };
  },

  async getWeightTrend(
    range: '7d' | '30d' | '90d' | 'all' = '30d',
  ): Promise<WeightTrendResponse> {
    return requestJson(
      `/api/v1/progress/weight?range=${range}`,
      WeightTrendResponseSchema,
    );
  },

  async logWeight(input: {
    date?: string;
    weight: number;
    weightUnit?: 'KG' | 'LB';
    source?: ActivitySource;
    note?: string;
  }) {
    const WeightLogCreateSchema = z.object({
      entry: z.object({
        id: z.string(),
        date: z.string(),
        weightKg: z.number(),
      }),
      syncedProfileWeight: z.boolean(),
    });
    return requestJson('/api/v1/progress/weight', WeightLogCreateSchema, {
      method: 'POST',
      headers: { 'x-idempotency-key': createIdempotencyKey() },
      body: JSON.stringify(input),
    });
  },

  async deleteWeight(id: string): Promise<{ deleted: boolean }> {
    await requestJson(
      `/api/v1/progress/weight/${encodeURIComponent(id)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
    return { deleted: true };
  },

  async getBodyMeasurements(
    limit = 20,
  ): Promise<MeasurementsProgressResponse> {
    return requestJson(
      `/api/v1/progress/measurements?limit=${limit}`,
      MeasurementsProgressResponseSchema,
    );
  },

  async logBodyMeasurement(input: {
    measuredAt?: string;
    lengthUnit?: 'CM' | 'IN';
    waist?: number;
    chest?: number;
    shoulders?: number;
    arms?: number;
    thighs?: number;
    hips?: number;
    neck?: number;
    estimatedBodyFatPct?: number;
    estimationMethod?: BodyFatEstimationMethod;
  }) {
    return requestJson('/api/v1/progress/measurements', z.unknown(), {
      method: 'POST',
      headers: { 'x-idempotency-key': createIdempotencyKey() },
      body: JSON.stringify(input),
    });
  },

  async deleteBodyMeasurement(id: string): Promise<{ deleted: boolean }> {
    await requestJson(
      `/api/v1/progress/measurements/${encodeURIComponent(id)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
    return { deleted: true };
  },

  async getProgressPhotos(
    angle?: ProgressPhotoAngle,
  ): Promise<ProgressPhotosResponse> {
    const qs = angle ? `?angle=${encodeURIComponent(angle)}` : '';
    return requestJson(
      `/api/v1/progress/photos${qs}`,
      ProgressPhotosResponseSchema,
    );
  },

  async uploadProgressPhoto(input: {
    file: File;
    angle: ProgressPhotoAngle;
    takenDate?: string;
    lightingNote?: string;
    poseNote?: string;
    isFastedMorning?: boolean;
  }) {
    const form = new FormData();
    form.append('photo', input.file);
    form.append('angle', input.angle);
    if (input.takenDate) form.append('takenDate', input.takenDate);
    if (input.lightingNote) form.append('lightingNote', input.lightingNote);
    if (input.poseNote) form.append('poseNote', input.poseNote);
    form.append('isFastedMorning', String(Boolean(input.isFastedMorning)));

    return requestJson(
      '/api/v1/progress/photos',
      UploadProgressPhotoResponseSchema,
      {
        method: 'POST',
        body: form,
      },
    );
  },

  async deleteProgressPhoto(photoId: string): Promise<{ deleted: boolean }> {
    await requestJson(
      `/api/v1/progress/photos/${encodeURIComponent(photoId)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
    return { deleted: true };
  },

  async getDailyHabits(
    date: string = formatLocalDateYYYYMMDD(),
  ): Promise<DailyHabitsResponse> {
    return requestJson(
      `/api/v1/habits/daily?date=${encodeURIComponent(date)}`,
      DailyHabitsResponseSchema,
    );
  },

  async toggleHabit(input: {
    date: string;
    habitKey: string;
    label: string;
    completed: boolean;
    targetValue?: number;
    actualValue?: number;
    unit?: string;
  }): Promise<DailyHabitsResponse> {
    return requestJson('/api/v1/habits/toggle', DailyHabitsResponseSchema, {
      method: 'POST',
      headers: { 'x-idempotency-key': createIdempotencyKey() },
      body: JSON.stringify(input),
    });
  },

  async getHabitSummary(range: '7d' | '30d' = '7d') {
    return requestJson(
      `/api/v1/habits/summary?range=${range}`,
      HabitSummaryResponseSchema,
    );
  },

  async getDailyRecovery(
    date: string = formatLocalDateYYYYMMDD(),
  ): Promise<DailyRecoveryResponse> {
    return requestJson(
      `/api/v1/recovery/daily?date=${encodeURIComponent(date)}`,
      DailyRecoveryResponseSchema,
    );
  },

  async getRecoveryLogs(
    range: '7d' | '30d' = '7d',
  ): Promise<RecoveryLogsHistoryResponse> {
    return requestJson(
      `/api/v1/recovery/logs?range=${range}`,
      RecoveryLogsHistoryResponseSchema,
    );
  },

  async upsertRecoveryLog(input: {
    date: string;
    sleepHours: number;
    sleepQuality: number;
    sorenessScore: number;
    stressScore: number;
    energyScore: number;
    painAreas?: string[];
    painSeverity?: number;
    sharpPain?: boolean;
    notes?: string;
  }): Promise<SleepRecoveryLogItem> {
    return requestJson('/api/v1/recovery/daily', SleepRecoveryLogItemSchema, {
      method: 'PUT',
      headers: { 'x-idempotency-key': createIdempotencyKey() },
      body: JSON.stringify(input),
    });
  },

  async reportInjury(input: {
    date?: string;
    painAreas: string[];
    painSeverity: number;
    sharpPain?: boolean;
    notes?: string;
  }): Promise<SleepRecoveryLogItem> {
    return requestJson(
      '/api/v1/recovery/injury-report',
      SleepRecoveryLogItemSchema,
      {
        method: 'POST',
        headers: { 'x-idempotency-key': createIdempotencyKey() },
        body: JSON.stringify(input),
      },
    );
  },

  // Phase 5 Transformation, Meal Plans, Coach Threads, Workout Assist & Weekly PDF Reports
  async getTransformationSummary() {
    const { TransformationSummaryResponseSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/transformation/summary',
      TransformationSummaryResponseSchema,
    );
  },

  async evaluateTransformation(input?: {
    windowDays?: 14 | 21 | 28;
    includeAiRationale?: boolean;
  }) {
    const { TransformationAssessmentSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/transformation/evaluate',
      z.object({ assessment: TransformationAssessmentSchema }),
      {
        method: 'POST',
        headers: { 'x-idempotency-key': createIdempotencyKey() },
        body: JSON.stringify(input ?? {}),
      },
    );
  },

  async applyTransformationAdjustment(assessmentId: string) {
    return requestJson(
      '/api/v1/transformation/apply-adjustment',
      z.object({ applied: z.boolean() }),
      {
        method: 'POST',
        headers: { 'x-idempotency-key': createIdempotencyKey() },
        body: JSON.stringify({ assessmentId, confirmAdjustment: true }),
      },
    );
  },

  async dismissTransformationAssessment(assessmentId: string) {
    return requestJson(
      '/api/v1/transformation/dismiss',
      z.object({ dismissed: z.boolean(), id: z.string().optional() }),
      {
        method: 'POST',
        body: JSON.stringify({ assessmentId }),
      },
    );
  },

  async getCurrentMealPlan() {
    const { CurrentMealPlanResponseSchema } = await import('@/lib/contracts/api');
    return requestJson('/api/v1/meal-plans/current', CurrentMealPlanResponseSchema);
  },

  async generateMealPlan(input: {
    days?: number;
    mealsPerDay?: number;
    cuisinePreference?: string;
    maxCookingMinutes?: number;
    dailyBudget?: number;
    currency?: string;
    notes?: string;
  }) {
    const { MealPlanSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/meal-plans/generate',
      z.object({
        plan: MealPlanSchema,
        allergenProfileIncomplete: z.boolean().optional(),
      }),
      {
        method: 'POST',
        headers: { 'x-idempotency-key': createIdempotencyKey() },
        body: JSON.stringify(input),
      },
    );
  },

  async substituteMealPlanSlot(
    slotId: string,
    input?: { reason?: string; targetCalories?: number },
  ) {
    const { MealPlanSlotSchema } = await import('@/lib/contracts/api');
    return requestJson(
      `/api/v1/meal-plans/slots/${encodeURIComponent(slotId)}/substitute`,
      z.object({ slot: MealPlanSlotSchema }),
      {
        method: 'POST',
        headers: { 'x-idempotency-key': createIdempotencyKey() },
        body: JSON.stringify(input ?? {}),
      },
    );
  },

  async toggleGroceryItem(planId: string, itemId: string, isChecked: boolean) {
    const { GroceryListItemSchema } = await import('@/lib/contracts/api');
    return requestJson(
      `/api/v1/meal-plans/${encodeURIComponent(planId)}/groceries/${encodeURIComponent(itemId)}`,
      z.object({ item: GroceryListItemSchema }),
      {
        method: 'PATCH',
        body: JSON.stringify({ isChecked }),
      },
    );
  },

  async getCoachThreads() {
    const { CoachThreadSummarySchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/ai/coach/threads',
      z.object({ items: z.array(CoachThreadSummarySchema) }),
    );
  },

  async createCoachThread(input: { title?: string; initialMessage?: string }) {
    const { CoachMessageSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/ai/coach/threads',
      z.object({
        thread: z.object({ id: z.string(), title: z.string(), lastMessageAt: z.string(), createdAt: z.string() }),
        messages: z.array(CoachMessageSchema),
      }),
      {
        method: 'POST',
        headers: { 'x-idempotency-key': createIdempotencyKey() },
        body: JSON.stringify(input),
      },
    );
  },

  async getCoachThread(threadId: string) {
    const { CoachMessageSchema } = await import('@/lib/contracts/api');
    return requestJson(
      `/api/v1/ai/coach/threads/${encodeURIComponent(threadId)}`,
      z.object({
        thread: z.object({ id: z.string(), title: z.string(), lastMessageAt: z.string(), createdAt: z.string() }),
        messages: z.array(CoachMessageSchema),
      }),
    );
  },

  async sendCoachMessage(threadId: string, content: string) {
    const { CoachMessageSchema } = await import('@/lib/contracts/api');
    return requestJson(
      `/api/v1/ai/coach/threads/${encodeURIComponent(threadId)}/messages`,
      z.object({
        thread: z.object({ id: z.string(), title: z.string(), lastMessageAt: z.string(), createdAt: z.string() }),
        userMessage: CoachMessageSchema,
        assistantMessage: CoachMessageSchema,
      }),
      {
        method: 'POST',
        headers: { 'x-idempotency-key': createIdempotencyKey() },
        body: JSON.stringify({ content }),
      },
    );
  },

  async getAiWorkoutAssist(input: {
    mode: 'SWAP_EXERCISE' | 'ADJUST_FATIGUE' | 'FORM_CUE' | 'PROGRESSION';
    exerciseName?: string;
    equipmentAvailable?: string[];
    readinessScore?: number;
    painAreas?: string[];
    notes?: string;
  }) {
    const { WorkoutAssistResponseSchema } = await import('@/lib/contracts/api');
    return requestJson('/api/v1/ai/workout/assist', WorkoutAssistResponseSchema, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async getAiUsage() {
    return requestJson(
      '/api/v1/ai/usage',
      z.object({
        summary: z.object({
          totalRequests: z.number(),
          totalPromptTokens: z.number(),
          totalResponseTokens: z.number(),
          totalEstimatedCostUsd: z.number().optional(),
        }),
        quota: z
          .object({
            planTier: z.string(),
            requestsToday: z.number(),
            maxRequestsPerDay: z.number(),
            remainingRequestsToday: z.number(),
          })
          .optional(),
      }),
    );
  },

  async getWeeklyReports() {
    const { WeeklyReportSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/reports/weekly',
      z.object({ items: z.array(WeeklyReportSchema) }),
    );
  },

  async generateWeeklyReport(weekStartDate?: string) {
    const { WeeklyReportSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/reports/weekly/generate',
      z.object({ report: WeeklyReportSchema }),
      {
        method: 'POST',
        headers: { 'x-idempotency-key': createIdempotencyKey() },
        body: JSON.stringify(weekStartDate ? { weekStartDate } : {}),
      },
    );
  },

  async getWeeklyReportDetail(reportId: string) {
    const { WeeklyReportDetailSchema } = await import('@/lib/contracts/api');
    return requestJson(
      `/api/v1/reports/weekly/${encodeURIComponent(reportId)}`,
      WeeklyReportDetailSchema,
    );
  },

  // =========================================================================
  // Phase 6: Meal Photo Scan, Voice Parsing, Barcode, Web Push & Wearables
  // =========================================================================

  async analyzeMealPhoto(file: File, mealHint?: string) {
    const { MealPhotoAnalysisResponseSchema } = await import('@/lib/contracts/api');
    const form = new FormData();
    form.append('image', file);
    if (mealHint && mealHint.trim().length > 0) {
      form.append('mealHint', mealHint.trim().slice(0, 300));
    }
    return requestJson(
      '/api/v1/ai/nutrition/analyze-meal',
      MealPhotoAnalysisResponseSchema,
      {
        method: 'POST',
        body: form,
      },
    );
  },

  async parseVoiceMeal(input: {
    transcript: string;
    mealTypeHint?: string;
    locale?: string;
  }) {
    const { VoiceMealParseResponseSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/ai/nutrition/parse-voice-text',
      VoiceMealParseResponseSchema,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },

  async lookupFoodByBarcode(code: string) {
    const { BarcodeLookupResponseSchema } = await import('@/lib/contracts/api');
    return requestJson(
      `/api/v1/foods/barcode/${encodeURIComponent(code.trim())}`,
      BarcodeLookupResponseSchema,
    );
  },

  async getNotificationVapidKey() {
    const { VapidPublicKeyResponseSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/notifications/vapid-public-key',
      VapidPublicKeyResponseSchema,
    );
  },

  async getNotificationPreferences() {
    const { NotificationPreferenceSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/notifications/preferences',
      NotificationPreferenceSchema,
    );
  },

  async updateNotificationPreferences(input: Record<string, unknown>) {
    const { NotificationPreferenceSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/notifications/preferences',
      NotificationPreferenceSchema,
      {
        method: 'PUT',
        body: JSON.stringify(input),
      },
    );
  },

  async listPushSubscriptions() {
    const { PushSubscriptionSummarySchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/notifications/subscriptions',
      z.object({ subscriptions: z.array(PushSubscriptionSummarySchema) }),
    );
  },

  async registerPushSubscription(input: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    deviceLabel?: string;
    userAgent?: string;
  }) {
    const { PushSubscriptionSummarySchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/notifications/subscriptions',
      PushSubscriptionSummarySchema,
      {
        method: 'POST',
        headers: { 'x-idempotency-key': createIdempotencyKey() },
        body: JSON.stringify(input),
      },
    );
  },

  async deletePushSubscription(id: string) {
    return requestJson(
      `/api/v1/notifications/subscriptions/${encodeURIComponent(id)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
  },

  async dispatchTestNotification(
    type:
      | 'TEST'
      | 'MEAL_REMINDER'
      | 'HYDRATION'
      | 'WORKOUT'
      | 'SLEEP_BEDTIME'
      | 'WAKE_UP_ALARM' = 'TEST',
  ) {
    const { TestDispatchResponseSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/notifications/test-dispatch',
      TestDispatchResponseSchema,
      {
        method: 'POST',
        body: JSON.stringify({ type }),
      },
    );
  },

  async getGoogleFitStatus() {
    const { GoogleFitStatusSchema } = await import('@/lib/contracts/api');
    return requestJson('/api/auth/google-fit/status', GoogleFitStatusSchema, {
      method: 'GET',
    });
  },

  async syncGoogleFitSteps(input: { startDate?: string; endDate?: string } = {}) {
    const { GoogleFitSyncResponseSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/wearables/google-fit/sync',
      GoogleFitSyncResponseSchema,
      {
        method: 'POST',
        headers: { 'x-idempotency-key': createIdempotencyKey() },
        body: JSON.stringify(input),
      },
    );
  },

  async getWearableConnections() {
    const { WearableConnectionsResponseSchema } = await import(
      '@/lib/contracts/api'
    );
    return requestJson(
      '/api/v1/wearables/connections',
      WearableConnectionsResponseSchema,
    );
  },

  async configureWearableConnection(input: {
    provider: 'APPLE_HEALTH' | 'HEALTH_CONNECT' | 'GOOGLE_FIT' | 'GARMIN' | 'FITBIT' | 'STRAVA';
    status?: 'CONNECTED' | 'PAUSED' | 'DISCONNECTED';
    deviceLabel?: string;
    scopes?: Array<'STEPS' | 'CARDIO' | 'WEIGHT'>;
  }) {
    const { WearableConnectionItemSchema } = await import('@/lib/contracts/api');
    return requestJson(
      '/api/v1/wearables/connections',
      WearableConnectionItemSchema,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },

  async deleteWearableConnection(
    provider: 'APPLE_HEALTH' | 'HEALTH_CONNECT' | 'GOOGLE_FIT' | 'GARMIN' | 'FITBIT' | 'STRAVA',
  ) {
    return requestJson(
      `/api/v1/wearables/connections/${encodeURIComponent(provider)}`,
      z.object({ deleted: z.boolean(), provider: z.string() }),
      { method: 'DELETE' },
    );
  },

  async importWearableData(input: {
    provider: 'APPLE_HEALTH' | 'HEALTH_CONNECT' | 'GOOGLE_FIT' | 'GARMIN' | 'FITBIT' | 'STRAVA';
    format: 'JSON' | 'CSV';
    csvPayload?: string;
    dailyActivity?: Array<{
      date: string;
      steps: number;
      activeMinutes?: number;
      distanceKm?: number;
      estimatedActiveKcal?: number;
      externalHash?: string;
    }>;
    cardioSessions?: Array<{
      activityType: string;
      intensity?: string;
      startedAt: string;
      endedAt: string;
      distanceKm?: number;
      avgHeartRateBpm?: number;
      caloriesBurnedOverride?: number;
      externalHash?: string;
    }>;
    weightEntries?: Array<{
      date: string;
      weight: number;
      weightUnit?: 'KG' | 'LB';
      note?: string;
    }>;
  }) {
    const { WearableImportResponseSchema } = await import('@/lib/contracts/api');
    return requestJson('/api/v1/wearables/import', WearableImportResponseSchema, {
      method: 'POST',
      headers: { 'x-idempotency-key': createIdempotencyKey() },
      body: JSON.stringify(input),
    });
  },

  // =========================================================================
  // Phase 7: Account Export/Deletion (M14) & Admin Console (M15)
  // =========================================================================

  async downloadMyDataExport(): Promise<void> {
    const response = await fetch('/api/v1/users/me/export', {
      credentials: 'same-origin',
    });
    if (!response.ok) {
      throw new ApiError(`Failed to export account data (HTTP ${response.status})`, response.status);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = `nutriai-export-${formatLocalDateYYYYMMDD()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      URL.revokeObjectURL(url);
    }
  },

  async deleteMyAccount(
    input: string | { currentPassword?: string; confirmText?: string },
  ) {
    const bodyPayload =
      typeof input === 'string' ? { currentPassword: input } : input;
    return requestJson(
      '/api/v1/users/me',
      z.object({ deleted: z.boolean(), deletedAt: z.string() }),
      {
        method: 'DELETE',
        body: JSON.stringify(bodyPayload),
      },
    );
  },

  async getAdminOverview() {
    const { AdminOverviewResponseSchema } = await import('@/lib/contracts/api');
    return requestJson('/api/v1/admin/overview', AdminOverviewResponseSchema);
  },

  async getAdminUsers(params: { q?: string; page?: number; includeDeleted?: boolean } = {}) {
    const { AdminUserRowSchema } = await import('@/lib/contracts/api');
    const sp = new URLSearchParams();
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.page) sp.set('page', String(params.page));
    if (params.includeDeleted) sp.set('includeDeleted', 'true');
    const qs = sp.toString();
    return requestJson(
      `/api/v1/admin/users${qs ? `?${qs}` : ''}`,
      z.object({
        items: z.array(AdminUserRowSchema),
        meta: z.object({ page: z.number(), limit: z.number(), total: z.number() }),
      }),
    );
  },

  async updateAdminUser(
    id: string,
    input: { planTier?: 'FREE' | 'PRO'; role?: 'USER' | 'ADMIN'; isDeleted?: boolean },
  ) {
    const { AdminUserRowSchema } = await import('@/lib/contracts/api');
    return requestJson(`/api/v1/admin/users/${encodeURIComponent(id)}`, AdminUserRowSchema, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async getAdminFoods(params: { q?: string; scope?: 'ALL' | 'GLOBAL' | 'CUSTOM' } = {}) {
    const { AdminFoodRowSchema } = await import('@/lib/contracts/api');
    const sp = new URLSearchParams();
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.scope) sp.set('scope', params.scope);
    const qs = sp.toString();
    return requestJson(
      `/api/v1/admin/foods${qs ? `?${qs}` : ''}`,
      z.object({
        items: z.array(AdminFoodRowSchema),
        meta: z.object({ page: z.number(), limit: z.number(), total: z.number() }),
      }),
    );
  },

  async createAdminFood(input: Record<string, unknown>) {
    return requestJson('/api/v1/admin/foods', FoodCatalogItemSchema, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateAdminFood(id: string, input: Record<string, unknown>) {
    return requestJson(
      `/api/v1/admin/foods/${encodeURIComponent(id)}`,
      FoodCatalogItemSchema,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },

  async deleteAdminFood(id: string) {
    return requestJson(
      `/api/v1/admin/foods/${encodeURIComponent(id)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
  },

  async getAdminExercises(params: { q?: string; scope?: 'ALL' | 'GLOBAL' | 'CUSTOM' } = {}) {
    const { AdminExerciseRowSchema } = await import('@/lib/contracts/api');
    const sp = new URLSearchParams();
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.scope) sp.set('scope', params.scope);
    const qs = sp.toString();
    return requestJson(
      `/api/v1/admin/exercises${qs ? `?${qs}` : ''}`,
      z.object({
        items: z.array(AdminExerciseRowSchema),
        meta: z.object({ page: z.number(), limit: z.number(), total: z.number() }),
      }),
    );
  },

  async createAdminExercise(input: Record<string, unknown>) {
    return requestJson('/api/v1/admin/exercises', ExerciseCatalogItemSchema, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateAdminExercise(id: string, input: Record<string, unknown>) {
    return requestJson(
      `/api/v1/admin/exercises/${encodeURIComponent(id)}`,
      ExerciseCatalogItemSchema,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },

  async deleteAdminExercise(id: string) {
    return requestJson(
      `/api/v1/admin/exercises/${encodeURIComponent(id)}`,
      DeleteResultSchema,
      { method: 'DELETE' },
    );
  },

  async getAdminAiUsage(days = 30) {
    const { AdminAiUsageResponseSchema } = await import('@/lib/contracts/api');
    return requestJson(
      `/api/v1/admin/ai-usage?days=${days}`,
      AdminAiUsageResponseSchema,
    );
  },

  async getAdminAuditLogs(limit = 25) {
    const { AdminAuditLogRowSchema } = await import('@/lib/contracts/api');
    return requestJson(
      `/api/v1/admin/audit-logs?limit=${limit}`,
      z.object({
        items: z.array(AdminAuditLogRowSchema),
        meta: z.object({ page: z.number(), limit: z.number(), total: z.number() }),
      }),
    );
  },
};

export const apiClient = nutriApi;
