'use client';

import React, { useState } from 'react';
import { ArrowLeftRight, Plus, Search, Trash2, Utensils } from 'lucide-react';
import {
  LogMealPayloadSchema,
  type FoodCatalogItem,
  type FoodSubstitute,
  type MealType,
} from '@/lib/contracts/api';
import { useLogMealMutation } from '@/hooks/use-nutrition';
import {
  buildLocalDateTimestamp,
  calculateMealSubtotals,
  CANONICAL_MEAL_SLOTS,
  formatMealTypeLabel,
  formatNullableNutrient,
  roundMacro,
} from '@/lib/nutrition-math';
import { cn } from '@/lib/utils';
import { ActionButton, SpecularCard, StatusBadge } from '@/components/ui/primitives';
import { FoodSearchDrawer, type SelectedFoodDraft } from './FoodSearchDrawer';
import { SubstitutePanel } from './SubstitutePanel';

export interface StagedMealFood {
  localId: string;
  catalogItemId?: string;
  name: string;
  servingSize: number;
  servingUnit: string;
  totalGrams?: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
}

export interface MealBuilderFormProps {
  selectedDate: string;
  mealType?: MealType;
  onMealTypeChange?: (mealType: MealType) => void;
  stagedFoods?: StagedMealFood[];
  onStagedFoodsChange?: (foods: StagedMealFood[]) => void;
  searchOpen?: boolean;
  onSearchOpenChange?: (open: boolean) => void;
  swapNotice?: string | null;
  onClearSwapNotice?: () => void;
}

function makeLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `food-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function MealBuilderForm({
  selectedDate,
  mealType: controlledMealType,
  onMealTypeChange,
  stagedFoods: controlledStagedFoods,
  onStagedFoodsChange,
  searchOpen: controlledSearchOpen,
  onSearchOpenChange,
  swapNotice,
  onClearSwapNotice,
}: MealBuilderFormProps) {
  const [internalMealType, setInternalMealType] = useState<MealType>('LUNCH');
  const [internalFoods, setInternalFoods] = useState<StagedMealFood[]>([]);

  const mealType = controlledMealType ?? internalMealType;
  const setMealType = onMealTypeChange ?? setInternalMealType;
  const stagedFoods = controlledStagedFoods ?? internalFoods;
  const setStagedFoods = onStagedFoodsChange ?? setInternalFoods;

  const [internalSearchOpen, setInternalSearchOpen] = useState(false);
  const searchOpen = controlledSearchOpen ?? internalSearchOpen;
  const setSearchOpen = onSearchOpenChange ?? setInternalSearchOpen;
  const [manualOpen, setManualOpen] = useState(false);

  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFat, setManualFat] = useState('');
  const [manualFiber, setManualFiber] = useState('');
  const [manualServingSize, setManualServingSize] = useState('1');
  const [manualServingUnit, setManualServingUnit] = useState('serving');

  const [formError, setFormError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const [swapTarget, setSwapTarget] = useState<{
    foodItemId: string;
    foodName: string;
    targetGrams?: number;
    replaceLocalId?: string;
  } | null>(null);

  const logMealMutation = useLogMealMutation(selectedDate);
  const subtotals = calculateMealSubtotals(stagedFoods);

  function handleAddFromSearch(draft: SelectedFoodDraft) {
    setFormError(null);
    setSuccessNotice(null);
    const nextItem: StagedMealFood = {
      localId: makeLocalId(),
      catalogItemId: draft.catalogItem.id,
      name: draft.catalogItem.name,
      servingSize:
        draft.servingUnit === 'g' ? draft.totalGrams : draft.quantity,
      servingUnit: draft.servingUnit,
      totalGrams: draft.totalGrams,
      calories: draft.calories,
      protein: draft.protein,
      carbs: draft.carbs,
      fat: draft.fat,
      fiber: draft.fiber,
      sugar: draft.sugar,
      sodium: draft.sodium,
    };
    setStagedFoods([...stagedFoods, nextItem]);
  }

  function handleAddManualItem(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSuccessNotice(null);

    const trimmedName = manualName.trim();
    if (!trimmedName) {
      setFormError('Food name is required.');
      return;
    }

    const caloriesVal = Number(manualCalories);
    const proteinVal = Number(manualProtein);
    const carbsVal = Number(manualCarbs);
    const fatVal = Number(manualFat);
    const servingSizeVal = Number(manualServingSize) || 1;
    const fiberVal =
      manualFiber.trim() === '' ? null : Number(manualFiber);

    if (
      !Number.isFinite(caloriesVal) ||
      caloriesVal < 0 ||
      !Number.isFinite(proteinVal) ||
      proteinVal < 0 ||
      !Number.isFinite(carbsVal) ||
      carbsVal < 0 ||
      !Number.isFinite(fatVal) ||
      fatVal < 0 ||
      (fiberVal !== null && (!Number.isFinite(fiberVal) || fiberVal < 0))
    ) {
      setFormError('Enter valid non-negative numbers for macros.');
      return;
    }

    const nextItem: StagedMealFood = {
      localId: makeLocalId(),
      name: trimmedName,
      servingSize: Math.max(0.01, servingSizeVal),
      servingUnit: manualServingUnit.trim() || 'serving',
      calories: Math.round(caloriesVal),
      protein: roundMacro(proteinVal, 1),
      carbs: roundMacro(carbsVal, 1),
      fat: roundMacro(fatVal, 1),
      fiber: fiberVal !== null ? roundMacro(fiberVal, 1) : null,
      sugar: null,
      sodium: null,
    };

    setStagedFoods([...stagedFoods, nextItem]);
    setManualName('');
    setManualCalories('');
    setManualProtein('');
    setManualCarbs('');
    setManualFat('');
    setManualFiber('');
    setManualServingSize('1');
    setManualServingUnit('serving');
    setManualOpen(false);
  }

  function handleRequestSwapFromDrawer(food: FoodCatalogItem, targetGrams: number) {
    setSearchOpen(false);
    setSwapTarget({
      foodItemId: food.id,
      foodName: food.name,
      targetGrams,
    });
  }

  function handleUseSwap(swap: FoodSubstitute) {
    const replacement: StagedMealFood = {
      localId: makeLocalId(),
      catalogItemId: swap.foodItem.id,
      name: swap.foodItem.name,
      servingSize: swap.recommendedGrams,
      servingUnit: 'g',
      totalGrams: swap.recommendedGrams,
      calories: Math.round(swap.calories),
      protein: roundMacro(swap.protein, 1),
      carbs: roundMacro(swap.carbs, 1),
      fat: roundMacro(swap.fat, 1),
      fiber: swap.fiber ?? null,
      sugar: null,
      sodium: null,
    };

    if (swapTarget?.replaceLocalId) {
      setStagedFoods(
        stagedFoods.map((item) =>
          item.localId === swapTarget.replaceLocalId ? replacement : item,
        ),
      );
    } else {
      setStagedFoods([...stagedFoods, replacement]);
    }
    setSwapTarget(null);
  }

  async function handleSubmitMeal() {
    setFormError(null);
    setSuccessNotice(null);

    const payloadCandidate = {
      mealType,
      timestamp: buildLocalDateTimestamp(selectedDate),
      foods: stagedFoods.map((item) => ({
        name: item.name,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
        servingSize: item.servingSize,
        servingUnit: item.servingUnit,
        fiber: item.fiber,
        sugar: item.sugar,
        sodium: item.sodium,
        catalogItemId: item.catalogItemId,
      })),
    };

    const parsed = LogMealPayloadSchema.safeParse(payloadCandidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Add at least one food item.');
      return;
    }

    try {
      await logMealMutation.mutateAsync(parsed.data);
      setStagedFoods([]);
      onClearSwapNotice?.();
      setSuccessNotice(`Logged to ${formatMealTypeLabel(mealType)}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to log meal.');
    }
  }

  return (
    <SpecularCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Utensils className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="text-base font-semibold">Meal Composer</h2>
        </div>
        <StatusBadge tone="neutral">6 Meal Slots</StatusBadge>
      </div>

      {swapNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/10 px-3 py-2 text-xs text-[var(--accent-primary)]"
        >
          <span>{swapNotice}</span>
          {onClearSwapNotice && (
            <button
              type="button"
              onClick={onClearSwapNotice}
              className="min-h-[44px] px-2 font-semibold underline"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* 6 Meal Slots */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select meal slot">
        {CANONICAL_MEAL_SLOTS.map((slot) => {
          const active = mealType === slot;
          return (
            <button
              key={slot}
              type="button"
              aria-pressed={active}
              onClick={() => setMealType(slot)}
              className={cn(
                'min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors',
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              {formatMealTypeLabel(slot)}
            </button>
          );
        })}
      </div>

      {/* Entry Mode Triggers */}
      <div className="flex flex-wrap gap-2">
        <ActionButton
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex-1 sm:flex-initial"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          Search &amp; Add Food
        </ActionButton>
        <ActionButton
          type="button"
          variant="secondary"
          onClick={() => setManualOpen((prev) => !prev)}
          className="flex-1 sm:flex-initial"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Quick Manual Entry
        </ActionButton>
      </div>

      {/* Collapsible Quick Manual Entry */}
      {manualOpen && (
        <form
          onSubmit={handleAddManualItem}
          className="grid gap-2.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3.5 sm:grid-cols-2"
        >
          <input
            type="text"
            required
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            placeholder="Food name (e.g., Paneer Bhurji)"
            aria-label="Manual food name"
            className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] sm:col-span-2"
          />
          <input
            type="number"
            min="0"
            step="any"
            required
            value={manualCalories}
            onChange={(e) => setManualCalories(e.target.value)}
            placeholder="Calories (kcal)"
            aria-label="Manual calories"
            className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
          />
          <input
            type="number"
            min="0"
            step="any"
            required
            value={manualProtein}
            onChange={(e) => setManualProtein(e.target.value)}
            placeholder="Protein (g)"
            aria-label="Manual protein"
            className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
          />
          <input
            type="number"
            min="0"
            step="any"
            required
            value={manualCarbs}
            onChange={(e) => setManualCarbs(e.target.value)}
            placeholder="Carbs (g)"
            aria-label="Manual carbs"
            className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
          />
          <input
            type="number"
            min="0"
            step="any"
            required
            value={manualFat}
            onChange={(e) => setManualFat(e.target.value)}
            placeholder="Fat (g)"
            aria-label="Manual fat"
            className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
          />
          <input
            type="number"
            min="0"
            step="any"
            value={manualFiber}
            onChange={(e) => setManualFiber(e.target.value)}
            placeholder="Fiber (g, optional)"
            aria-label="Manual fiber"
            className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0.1"
              step="any"
              value={manualServingSize}
              onChange={(e) => setManualServingSize(e.target.value)}
              placeholder="Qty"
              aria-label="Manual serving size"
              className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={manualServingUnit}
              onChange={(e) => setManualServingUnit(e.target.value)}
              placeholder="Unit"
              aria-label="Manual serving unit"
              className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <ActionButton type="submit" variant="secondary">
              Add Item
            </ActionButton>
            <ActionButton
              type="button"
              variant="ghost"
              onClick={() => setManualOpen(false)}
            >
              Cancel
            </ActionButton>
          </div>
        </form>
      )}

      {/* Staged Items */}
      {stagedFoods.length > 0 && (
        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Staged for {formatMealTypeLabel(mealType)} ({stagedFoods.length})
            </span>
            <span className="tabular-nums text-xs font-semibold text-[var(--text-primary)]">
              {subtotals.calories} kcal · P {subtotals.protein}g · C {subtotals.carbs}g · F{' '}
              {subtotals.fat}g · Fiber {formatNullableNutrient(subtotals.fiber, 'g', 1)}
            </span>
          </div>

          <ul className="space-y-2" aria-label="Staged foods">
            {stagedFoods.map((item) => (
              <li
                key={item.localId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {item.name}
                  </p>
                  <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                    {item.servingSize} {item.servingUnit} · {item.calories} kcal · P{' '}
                    {item.protein}g · C {item.carbs}g · F {item.fat}g
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {item.catalogItemId && (
                    <button
                      type="button"
                      aria-label={`Swap ${item.name}`}
                      onClick={() =>
                        setSwapTarget({
                          foodItemId: item.catalogItemId ?? '',
                          foodName: item.name,
                          targetGrams: item.totalGrams,
                          replaceLocalId: item.localId,
                        })
                      }
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                    >
                      <ArrowLeftRight className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() =>
                      setStagedFoods(
                        stagedFoods.filter((f) => f.localId !== item.localId),
                      )
                    }
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--status-danger)] hover:bg-[var(--bg-elevated)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <ActionButton
            type="button"
            loading={logMealMutation.isPending}
            onClick={handleSubmitMeal}
            className="w-full sm:w-auto"
          >
            Log Meal
          </ActionButton>
        </div>
      )}

      {formError && (
        <p role="alert" className="text-xs text-[var(--status-danger)]">
          {formError}
        </p>
      )}
      {successNotice && (
        <p role="status" className="text-xs font-medium text-[var(--status-success)]">
          {successNotice}
        </p>
      )}

      <FoodSearchDrawer
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectFood={handleAddFromSearch}
        onRequestSwap={handleRequestSwapFromDrawer}
        actionLabel="Add to Meal"
      />

      <SubstitutePanel
        open={Boolean(swapTarget)}
        foodItemId={swapTarget?.foodItemId ?? null}
        foodName={swapTarget?.foodName ?? ''}
        targetGrams={swapTarget?.targetGrams}
        onClose={() => setSwapTarget(null)}
        onUseSwap={handleUseSwap}
      />
    </SpecularCard>
  );
}
