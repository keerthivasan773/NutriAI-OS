import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import NutritionPage from '@/app/nutrition/page';
import { nutriApi } from '@/lib/api/client';
import { useAppStore } from '@/stores/app-store';

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => <a href={href}>{children}</a>,
}));

vi.mock('@/hooks/use-session', () => ({
  useSession: () => ({
    authenticated: true,
    isLoading: false,
    user: {
      id: '11111111-1111-4111-8111-111111111111',
      email: 'arjun@nutriai.dev',
      name: 'Arjun',
      role: 'USER',
      planTier: 'FREE',
      onboardingCompletedAt: '2026-12-01T00:00:00.000Z',
    },
    refetch: vi.fn(),
    invalidateSession: vi.fn(),
  }),
}));

vi.mock('@/lib/api/client', () => ({
  nutriApi: {
    getDailyNutrition: vi.fn(),
    logWater: vi.fn(),
    logMeal: vi.fn(),
    deleteMeal: vi.fn(),
    searchFoods: vi.fn(),
    createCustomFood: vi.fn(),
    deleteCustomFood: vi.fn(),
    toggleFavoriteFood: vi.fn(),
    getRecipes: vi.fn(),
    createRecipe: vi.fn(),
    deleteRecipe: vi.fn(),
    getFoodSubstitutes: vi.fn(),
    getNutritionAnalytics: vi.fn(),
    updateNutritionGoals: vi.fn(),
  },
}));

function renderNutritionPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <NutritionPage />
    </QueryClientProvider>,
  );
}

const DAILY_FIXTURE = {
  date: '2026-12-02T00:00:00.000Z',
  summary: {
    totalCalories: 420,
    totalProtein: 22,
    totalCarbs: 48,
    totalFat: 14,
    totalFiber: null,
    totalSugar: null,
    totalSodium: null,
  },
  remaining: {
    calories: 1780,
    protein: 128,
    carbs: 192,
    fat: 56,
    fiber: null,
  },
  goals: {
    calories: 2200,
    protein: 150,
    carbohydrates: 240,
    fat: 70,
    fiber: 30,
    sugar: 50,
    sodium: 2300,
    water: 2500,
  },
  meals: [
    {
      id: '22222222-2222-4222-8222-222222222222',
      mealType: 'BREAKFAST',
      timestamp: '2026-12-02T08:00:00.000Z',
      foods: [
        {
          id: '33333333-3333-4333-8333-333333333333',
          name: 'Quick Masala Oats',
          calories: 420,
          protein: 22,
          carbohydrates: 48,
          fat: 14,
          servingSize: 1,
          servingUnit: 'bowl',
          fiber: null,
          sugar: null,
          sodium: null,
          catalogItemId: null,
        },
      ],
    },
  ],
  waterLogs: [],
};

const DAL_CATALOG_ITEM = {
  id: '44444444-4444-4444-8444-444444444444',
  seedKey: 'dal-tadka',
  createdByUserId: null,
  name: 'Dal Tadka',
  aliases: ['Toor Dal'],
  regionalName: 'तड़का दाल',
  cuisine: 'PAN_INDIAN' as const,
  category: 'Dal & Legumes',
  barcode: null,
  caloriesPer100g: 110,
  proteinPer100g: 6,
  carbsPer100g: 14,
  fatPer100g: 3.5,
  fiberPer100g: 3.2,
  sugarPer100g: null,
  sodiumMgPer100g: null,
  allergens: [],
  dietaryTags: ['VEGETARIAN', 'GLUTEN_FREE'],
  commonServings: [
    { label: '1 katori', unit: 'katori', grams: 150, isDefault: true },
    { label: '100g', unit: 'g', grams: 100, isDefault: false },
  ],
  isVerified: true,
  isFavorite: false,
  useCount: 0,
  lastUsedAt: null,
};

describe('NutritionPage (Phase 2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.getState().setSelectedDate('2026-12-02');
    vi.mocked(nutriApi.getDailyNutrition).mockResolvedValue(DAILY_FIXTURE);
    vi.mocked(nutriApi.searchFoods).mockResolvedValue({
      items: [DAL_CATALOG_ITEM],
      meta: { total: 1, limit: 30, offset: 0 },
    });
    vi.mocked(nutriApi.logMeal).mockResolvedValue({
      id: '55555555-5555-4555-8555-555555555555',
      mealType: 'LUNCH',
      timestamp: '2026-12-02T13:00:00.000Z',
      foods: [],
    });
    vi.mocked(nutriApi.getNutritionAnalytics).mockResolvedValue({
      range: '7d',
      daysInRange: 7,
      daysLogged: 1,
      hasSufficientData: false,
      insufficientData: true,
      message: null,
      averages: null,
      adherencePct: null,
      proteinConsistencyPct: null,
      macroSplitPct: null,
      dailySeries: [],
    });
  });

  it('renders null micronutrients honestly as -- without synthetic 0g defaults', async () => {
    renderNutritionPage();

    expect(await screen.findByText('Micronutrients')).toBeInTheDocument();
    expect(
      screen.getAllByText('Not tracked on unmeasured entries').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('--').length).toBeGreaterThanOrEqual(5);
  });

  it('searches Indian food, scales household katori portions, and logs with foods[].carbs', async () => {
    renderNutritionPage();

    const searchTrigger = await screen.findByRole('button', {
      name: /search & add food/i,
    });
    fireEvent.click(searchTrigger);

    const dialog = await screen.findByRole('dialog', {
      name: /food catalog search/i,
    });
    expect(dialog).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/search food catalog/i);
    fireEvent.change(searchInput, { target: { value: 'Dal' } });

    await waitFor(() => {
      expect(nutriApi.searchFoods).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'Dal' }),
      );
    });

    const dalButton = await screen.findByRole('button', { name: /1 katori/i });
    fireEvent.click(dalButton);

    const qtyInput = screen.getByLabelText(/serving quantity/i);
    fireEvent.change(qtyInput, { target: { value: '2' } });

    // 2 * 150g = 300g => 330 kcal, 42g carbs
    expect(await screen.findByText('300g')).toBeInTheDocument();
    expect(screen.getByText('330 kcal')).toBeInTheDocument();
    expect(screen.getByText('42g')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /add to meal/i }));

    const logMealButton = await screen.findByRole('button', { name: /^log meal$/i });
    fireEvent.click(logMealButton);

    await waitFor(() => {
      expect(nutriApi.logMeal).toHaveBeenCalledTimes(1);
    });

    const submittedPayload = vi.mocked(nutriApi.logMeal).mock.calls[0]?.[0];
    expect(submittedPayload?.mealType).toBe('LUNCH');
    expect(submittedPayload?.foods[0]).toMatchObject({
      name: 'Dal Tadka',
      catalogItemId: DAL_CATALOG_ITEM.id,
      calories: 330,
      protein: 18,
      carbs: 42,
      fat: 10.5,
      fiber: 9.6,
      servingSize: 2,
      servingUnit: 'katori',
    });
    expect(submittedPayload?.foods[0]).not.toHaveProperty('carbohydrates');
  });

  it('enforces honest insufficient-data gate when fewer than 2 days are logged in Analytics', async () => {
    renderNutritionPage();

    const analyticsTab = await screen.findByRole('tab', { name: /analytics/i });
    fireEvent.click(analyticsTab);

    expect(
      await screen.findByText(
        /log at least 2 days of meals to unlock 7d\/30d trends/i,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/calorie adherence/i)).not.toBeInTheDocument();
  });
});
