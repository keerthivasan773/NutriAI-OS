'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { nutriApi, type FoodSearchParams } from '@/lib/api/client';
import type {
  CreateCustomFoodPayload,
  CreateCustomRecipePayload,
  DailyNutritionResponse,
  LogMealPayload,
  UpdateNutritionGoalsPayload,
} from '@/lib/contracts/api';
import { buildLocalDateTimestamp, calculateMealSubtotals } from '@/lib/nutrition-math';
import { USER_GOALS_QUERY_KEY } from '@/hooks/use-user-profile';

export const NUTRITION_QUERY_KEYS = {
  daily: (date: string) => ['nutrition', 'daily', date] as const,
  analyticsRoot: ['nutrition', 'analytics'] as const,
  analytics: (range: '7d' | '30d') => ['nutrition', 'analytics', range] as const,
  foodsSearchRoot: ['foods', 'search'] as const,
  foodsSearch: (params: FoodSearchParams) => ['foods', 'search', params] as const,
  recipes: ['foods', 'recipes'] as const,
  substitutes: (foodItemId: string, targetGrams?: number) =>
    ['foods', 'substitutes', foodItemId, targetGrams ?? null] as const,
};

export function useDailyNutrition(date: string, enabled = true) {
  return useQuery({
    queryKey: NUTRITION_QUERY_KEYS.daily(date),
    queryFn: () => nutriApi.getDailyNutrition(date),
    enabled,
    staleTime: 30_000,
  });
}

export function useNutritionAnalytics(range: '7d' | '30d', enabled = true) {
  return useQuery({
    queryKey: NUTRITION_QUERY_KEYS.analytics(range),
    queryFn: () => nutriApi.getNutritionAnalytics(range),
    enabled,
    staleTime: 60_000,
  });
}

export function useFoodSearch(params: FoodSearchParams, enabled = true) {
  return useQuery({
    queryKey: NUTRITION_QUERY_KEYS.foodsSearch(params),
    queryFn: () => nutriApi.searchFoods(params),
    enabled,
    staleTime: 30_000,
  });
}

export function useCustomRecipes(enabled = true) {
  return useQuery({
    queryKey: NUTRITION_QUERY_KEYS.recipes,
    queryFn: () => nutriApi.getRecipes(),
    enabled,
    staleTime: 30_000,
  });
}

export function useFoodSubstitutes(
  foodItemId: string | null,
  targetGrams?: number,
  enabled = true,
) {
  return useQuery({
    queryKey: NUTRITION_QUERY_KEYS.substitutes(foodItemId ?? '', targetGrams),
    queryFn: () => {
      if (!foodItemId) {
        throw new Error('Food ID is required');
      }
      return nutriApi.getFoodSubstitutes(foodItemId, targetGrams);
    },
    enabled: Boolean(foodItemId) && enabled,
    staleTime: 60_000,
  });
}

export function useLogWaterMutation(date: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (amountMl: number = 250) =>
      nutriApi.logWater(amountMl, buildLocalDateTimestamp(date)),
    onMutate: async (amountMl: number = 250) => {
      const key = NUTRITION_QUERY_KEYS.daily(date);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<DailyNutritionResponse>(key);

      if (previous) {
        queryClient.setQueryData<DailyNutritionResponse>(key, {
          ...previous,
          waterLogs: [
            ...previous.waterLogs,
            {
              amount: amountMl,
              unit: 'ml',
              timestamp: buildLocalDateTimestamp(date),
            },
          ],
        });
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(NUTRITION_QUERY_KEYS.daily(date), context.previous);
      }
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: NUTRITION_QUERY_KEYS.daily(date) }),
        queryClient.invalidateQueries({ queryKey: NUTRITION_QUERY_KEYS.analyticsRoot }),
      ]);
    },
  });
}

export function useLogMealMutation(date: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: LogMealPayload) => nutriApi.logMeal(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: NUTRITION_QUERY_KEYS.daily(date) }),
        queryClient.invalidateQueries({ queryKey: NUTRITION_QUERY_KEYS.analyticsRoot }),
        queryClient.invalidateQueries({ queryKey: NUTRITION_QUERY_KEYS.foodsSearchRoot }),
      ]);
    },
  });
}

export function useDeleteMealMutation(date: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mealId: string) => nutriApi.deleteMeal(mealId),
    onMutate: async (mealId: string) => {
      const key = NUTRITION_QUERY_KEYS.daily(date);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<DailyNutritionResponse>(key);

      if (previous) {
        const nextMeals = previous.meals.filter((meal) => meal.id !== mealId);
        const allFoods = nextMeals.flatMap((meal) => meal.foods);
        const nextTotals = calculateMealSubtotals(allFoods);

        queryClient.setQueryData<DailyNutritionResponse>(key, {
          ...previous,
          meals: nextMeals,
          summary: {
            ...previous.summary,
            totalCalories: nextTotals.calories,
            totalProtein: nextTotals.protein,
            totalCarbs: nextTotals.carbs,
            totalFat: nextTotals.fat,
            totalFiber: nextTotals.fiber,
            totalSugar: nextTotals.sugar,
            totalSodium: nextTotals.sodium,
          },
          remaining: {
            calories: Math.max(0, previous.goals.calories - nextTotals.calories),
            protein: Math.max(0, previous.goals.protein - nextTotals.protein),
            carbs: Math.max(0, previous.goals.carbohydrates - nextTotals.carbs),
            fat: Math.max(0, previous.goals.fat - nextTotals.fat),
            fiber:
              nextTotals.fiber !== null
                ? Math.max(0, previous.goals.fiber - nextTotals.fiber)
                : null,
          },
        });
      }

      return { previous };
    },
    onError: (_err, _mealId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(NUTRITION_QUERY_KEYS.daily(date), context.previous);
      }
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: NUTRITION_QUERY_KEYS.daily(date) }),
        queryClient.invalidateQueries({ queryKey: NUTRITION_QUERY_KEYS.analyticsRoot }),
      ]);
    },
  });
}

export function useToggleFavoriteFoodMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      foodItemId,
      isFavorite,
    }: {
      foodItemId: string;
      isFavorite?: boolean;
    }) => nutriApi.toggleFavoriteFood(foodItemId, isFavorite),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: NUTRITION_QUERY_KEYS.foodsSearchRoot,
      });
    },
  });
}

export function useCreateCustomFoodMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCustomFoodPayload) =>
      nutriApi.createCustomFood(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: NUTRITION_QUERY_KEYS.foodsSearchRoot,
      });
    },
  });
}

export function useDeleteCustomFoodMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => nutriApi.deleteCustomFood(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: NUTRITION_QUERY_KEYS.foodsSearchRoot,
      });
    },
  });
}

export function useCreateRecipeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCustomRecipePayload) =>
      nutriApi.createRecipe(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: NUTRITION_QUERY_KEYS.recipes,
      });
    },
  });
}

export function useDeleteRecipeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (recipeId: string) => nutriApi.deleteRecipe(recipeId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: NUTRITION_QUERY_KEYS.recipes,
      });
    },
  });
}

export function useUpdateNutritionGoalsMutation(date: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateNutritionGoalsPayload) =>
      nutriApi.updateNutritionGoals(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: NUTRITION_QUERY_KEYS.daily(date) }),
        queryClient.invalidateQueries({ queryKey: NUTRITION_QUERY_KEYS.analyticsRoot }),
        queryClient.invalidateQueries({ queryKey: USER_GOALS_QUERY_KEY }),
      ]);
    },
  });
}
