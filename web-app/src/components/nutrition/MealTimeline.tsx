'use client';

import React from 'react';
import { ArrowLeftRight, Trash2 } from 'lucide-react';
import type {
  DailyNutritionResponse,
  FoodResponse,
  MealResponse,
  MealType,
} from '@/lib/contracts/api';
import {
  calculateMealSubtotals,
  CANONICAL_MEAL_SLOTS,
  formatMealTypeLabel,
  formatNullableNutrient,
} from '@/lib/nutrition-math';
import { SpecularCard } from '@/components/ui/primitives';

export interface MealTimelineProps {
  selectedDate: string;
  meals: MealResponse[];
  summary?: DailyNutritionResponse['summary'];
  onDeleteMeal: (mealId: string) => void;
  deletingMealId: string | null;
  onSwapFood?: (food: FoodResponse, mealType: MealType) => void;
}

export function MealTimeline({
  selectedDate,
  meals,
  summary,
  onDeleteMeal,
  deletingMealId,
  onSwapFood,
}: MealTimelineProps) {
  const groupedMeals = new Map<MealType, MealResponse[]>();
  for (const slot of CANONICAL_MEAL_SLOTS) {
    groupedMeals.set(slot, []);
  }
  for (const meal of meals) {
    const slot: MealType = CANONICAL_MEAL_SLOTS.includes(meal.mealType as MealType)
      ? (meal.mealType as MealType)
      : 'LUNCH';
    groupedMeals.get(slot)?.push(meal);
  }

  const totalFiber = summary?.totalFiber ?? null;
  const totalSugar = summary?.totalSugar ?? null;
  const totalSodium = summary?.totalSodium ?? null;
  const hasAnyUnmeasured =
    totalFiber === null || totalSugar === null || totalSodium === null;

  return (
    <div className="space-y-4">
      <SpecularCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Meal Timeline</h2>
          <span className="tabular-nums text-xs text-[var(--text-secondary)]">
            {meals.length} {meals.length === 1 ? 'meal' : 'meals'} on {selectedDate}
          </span>
        </div>

        <div className="space-y-3">
          {CANONICAL_MEAL_SLOTS.map((slot) => {
            const slotMeals = groupedMeals.get(slot) ?? [];
            const slotSubtotal = calculateMealSubtotals(
              slotMeals.flatMap((m) => m.foods),
            );

            return (
              <div
                key={slot}
                className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                    {formatMealTypeLabel(slot)}
                  </span>
                  <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                    {slotMeals.length > 0
                      ? `${slotSubtotal.calories} kcal · P ${slotSubtotal.protein}g`
                      : 'No items logged'}
                  </span>
                </div>

                {slotMeals.map((meal) => (
                  <div
                    key={meal.id}
                    className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-nums text-xs text-[var(--text-muted)]">
                        {new Date(meal.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <button
                        type="button"
                        disabled={deletingMealId === meal.id}
                        onClick={() => onDeleteMeal(meal.id)}
                        aria-label={`Delete ${formatMealTypeLabel(slot)} meal`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--status-danger)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <ul className="space-y-2">
                      {meal.foods.map((food) => (
                        <li
                          key={food.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--text-primary)]">
                              {food.name}
                            </p>
                            <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                              {food.servingSize} {food.servingUnit} ·{' '}
                              {Math.round(food.calories)} kcal · P{' '}
                              {food.protein.toFixed(1)}g · C{' '}
                              {food.carbohydrates.toFixed(1)}g · F{' '}
                              {food.fat.toFixed(1)}g
                              {food.fiber !== null && food.fiber !== undefined
                                ? ` · Fiber ${food.fiber.toFixed(1)}g`
                                : ''}
                            </p>
                          </div>

                          {food.catalogItemId && onSwapFood && (
                            <button
                              type="button"
                              onClick={() => onSwapFood(food, slot)}
                              aria-label={`Swap ${food.name}`}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                            >
                              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                              Swap
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </SpecularCard>

      <SpecularCard className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Micronutrients</h2>
          {summary?.micronutrientCoverage?.totalFoods !== undefined &&
            summary.micronutrientCoverage.totalFoods > 0 && (
              <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                Fiber tracked on {summary.micronutrientCoverage.fiberTrackedFoods ?? 0}/
                {summary.micronutrientCoverage.totalFoods} foods
              </span>
            )}
        </div>
        {hasAnyUnmeasured && (
          <p className="text-xs text-[var(--text-secondary)]">
            Not tracked on unmeasured entries
          </p>
        )}
        <div className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-5">
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
            <p className="text-xs text-[var(--text-secondary)]">Fiber</p>
            <p className="tabular-nums mt-1 text-base font-semibold">
              {formatNullableNutrient(totalFiber, 'g', 1)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
            <p className="text-xs text-[var(--text-secondary)]">Sugar</p>
            <p className="tabular-nums mt-1 text-base font-semibold">
              {formatNullableNutrient(totalSugar, 'g', 1)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
            <p className="text-xs text-[var(--text-secondary)]">Sodium</p>
            <p className="tabular-nums mt-1 text-base font-semibold">
              {formatNullableNutrient(totalSodium, 'mg', 0)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
            <p className="text-xs text-[var(--text-secondary)]">Iron</p>
            <p className="tabular-nums mt-1 text-base font-semibold">--</p>
          </div>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
            <p className="text-xs text-[var(--text-secondary)]">Vitamin D</p>
            <p className="tabular-nums mt-1 text-base font-semibold">--</p>
          </div>
        </div>
      </SpecularCard>
    </div>
  );
}
