import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FoodSearchDrawer } from '@/components/nutrition/FoodSearchDrawer';
import { ExerciseLibraryDrawer } from '@/components/workout/ExerciseLibraryDrawer';
import { nutriApi } from '@/lib/api/client';

vi.mock('@/lib/api/client', () => ({
  nutriApi: {
    searchFoods: vi.fn(),
    toggleFavoriteFood: vi.fn(),
    createCustomFood: vi.fn(),
    deleteCustomFood: vi.fn(),
    searchExerciseCatalog: vi.fn(),
    createCustomExercise: vi.fn(),
    deleteCustomExercise: vi.fn(),
  },
  apiClient: {
    searchFoods: vi.fn(),
  },
}));

describe('Mobile keyboard-safe FoodSearchDrawer & ModalViewportShell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(nutriApi.searchFoods).mockResolvedValue({
      items: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          seedKey: 'idli-steamed',
          createdByUserId: null,
          name: 'Steamed Idli',
          aliases: ['Idli', 'Rice Idli'],
          regionalName: null,
          cuisine: 'SOUTH_INDIAN',
          category: 'GRAIN',
          barcode: null,
          caloriesPer100g: 130,
          proteinPer100g: 4.2,
          carbsPer100g: 27,
          fatPer100g: 0.4,
          fiberPer100g: 1.2,
          sugarPer100g: 0.5,
          sodiumMgPer100g: 185,
          allergens: [],
          dietaryTags: ['VEGETARIAN'],
          commonServings: [
            { label: '1 piece (idli)', unit: 'idli', grams: 40, isDefault: true },
          ],
          isVerified: true,
          isFavorite: false,
          useCount: 0,
          lastUsedAt: null,
        },
      ],
      meta: { total: 1, limit: 50, offset: 0 },
    });
  });

  it('portals dialog above nav, resizes with visualViewport, and keeps results list separate from pinned search bar', async () => {
    const listeners: Record<string, Array<() => void>> = {};
    const mockVv = {
      offsetTop: 0,
      height: 800,
      addEventListener: (ev: string, cb: () => void) => {
        listeners[ev] = listeners[ev] ?? [];
        listeners[ev].push(cb);
      },
      removeEventListener: vi.fn(),
    };
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: mockVv,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <FoodSearchDrawer
          open={true}
          onClose={vi.fn()}
          onSelectFood={vi.fn()}
        />
      </QueryClientProvider>,
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Food Catalog Search',
    });
    // Portaled into document.body (outside wrapper container)
    expect(container.contains(dialog)).toBe(false);
    expect(document.body.contains(dialog)).toBe(true);
    expect(dialog.style.height).toBe('800px');

    // Simulate mobile virtual keyboard opening
    await act(async () => {
      mockVv.height = 410;
      listeners.resize?.forEach((cb) => cb());
    });
    expect(dialog.style.height).toBe('410px');

    const searchInput = screen.getByLabelText('Search food catalog');
    const resultsList = await screen.findByRole('list', {
      name: 'Food search results',
    });
    // Results live in their own scrollable container rather than pushing search input off-screen
    expect(resultsList.parentElement?.className).toContain('overflow-y-auto');
    expect(searchInput.closest('.shrink-0')).not.toBeNull();

    // Tapping a result blurs focused search input to close mobile keyboard cleanly
    searchInput.focus();
    expect(document.activeElement).toBe(searchInput);
    const idliBtn = await screen.findByRole('button', { name: /1 piece \(idli\)/i });
    fireEvent.click(idliBtn);
    expect(document.activeElement).not.toBe(searchInput);
  });

  it('portals ExerciseLibraryDrawer above nav, resizes with visualViewport, keeps pattern tabs single-row, and blurs search on Add', async () => {
    vi.mocked(nutriApi.searchExerciseCatalog).mockResolvedValue({
      items: [
        {
          id: 'ex-bench-1',
          seedKey: 'flat-barbell-bench-press',
          createdByUserId: null,
          name: 'Barbell Bench Press',
          aliases: ['Flat Bench'],
          primaryMuscle: 'Chest',
          secondaryMuscles: ['Triceps', 'Anterior Delts'],
          equipment: 'BARBELL',
          movementPattern: 'PUSH',
          visualCategory: 'STRENGTH',
          environment: ['GYM'],
          difficulty: 'BEGINNER',
          defaultSets: 3,
          defaultRepMin: 8,
          defaultRepMax: 12,
          defaultRestSeconds: 90,
          instructions: ['Retract shoulder blades and plant feet flat.'],
          isCompound: true,
          isVerified: true,
        },
      ],
      meta: { total: 1, limit: 50, offset: 0 },
    });

    const listeners: Record<string, Array<() => void>> = {};
    const mockVv = {
      offsetTop: 0,
      height: 780,
      addEventListener: (ev: string, cb: () => void) => {
        listeners[ev] = listeners[ev] ?? [];
        listeners[ev].push(cb);
      },
      removeEventListener: vi.fn(),
    };
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: mockVv,
    });

    const onSelectExercise = vi.fn();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <ExerciseLibraryDrawer
          open={true}
          onClose={vi.fn()}
          onSelectExercise={onSelectExercise}
          onCreateCustomExercise={vi.fn()}
          onDeleteCustomExercise={vi.fn()}
        />
      </QueryClientProvider>,
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Exercise Library',
    });
    expect(container.contains(dialog)).toBe(false);
    expect(document.body.contains(dialog)).toBe(true);
    expect(dialog.style.height).toBe('780px');

    await act(async () => {
      mockVv.height = 410;
      listeners.resize?.forEach((cb) => cb());
    });
    expect(dialog.style.height).toBe('410px');

    const searchInput = screen.getByLabelText('Search exercise library');
    const tablist = screen.getByRole('tablist', {
      name: 'Exercise movement pattern filters',
    });
    expect(tablist.className).toContain('overflow-x-auto');
    expect(searchInput.closest('.shrink-0')).not.toBeNull();

    const resultsList = await screen.findByRole('list', {
      name: 'Exercise search results',
    });
    expect(resultsList.parentElement?.className).toContain('overflow-y-auto');
    expect(resultsList.parentElement?.className).toContain('min-h-0');

    searchInput.focus();
    expect(document.activeElement).toBe(searchInput);
    const addBtn = await screen.findByRole('button', { name: /^Add$/i });
    fireEvent.click(addBtn);
    expect(document.activeElement).not.toBe(searchInput);
    expect(onSelectExercise).toHaveBeenCalledTimes(1);
  });
});
