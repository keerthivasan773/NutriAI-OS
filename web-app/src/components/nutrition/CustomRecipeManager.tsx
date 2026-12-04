'use client';

import React, { useState } from 'react';
import { BookOpen, Plus, Trash2 } from 'lucide-react';
import {
  CreateCustomRecipePayloadSchema,
  type CustomRecipe,
  type MealType,
} from '@/lib/contracts/api';
import {
  useCreateRecipeMutation,
  useCustomRecipes,
  useDeleteRecipeMutation,
  useLogMealMutation,
} from '@/hooks/use-nutrition';
import {
  buildLocalDateTimestamp,
  calculateRecipePerServing,
  CANONICAL_MEAL_SLOTS,
  formatMealTypeLabel,
  formatNullableNutrient,
} from '@/lib/nutrition-math';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  HonestEmptyState,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import { FoodSearchDrawer, type SelectedFoodDraft } from './FoodSearchDrawer';

interface DraftRecipeIngredient {
  localId: string;
  foodItemId: string;
  name: string;
  grams: number;
  servingLabel: string;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g: number | null;
}

export interface CustomRecipeManagerProps {
  selectedDate: string;
  enabled?: boolean;
}

export function CustomRecipeManager({
  selectedDate,
  enabled = true,
}: CustomRecipeManagerProps) {
  const recipesQuery = useCustomRecipes(enabled);
  const createRecipeMutation = useCreateRecipeMutation();
  const deleteRecipeMutation = useDeleteRecipeMutation();
  const logMealMutation = useLogMealMutation(selectedDate);

  const [createOpen, setCreateOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [recipeName, setRecipeName] = useState('');
  const [servings, setServings] = useState('2');
  const [instructions, setInstructions] = useState('');
  const [ingredients, setIngredients] = useState<DraftRecipeIngredient[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const [logSlot, setLogSlot] = useState<MealType>('LUNCH');
  const [loggingRecipeId, setLoggingRecipeId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [logError, setLogError] = useState<string | null>(null);

  const numericServings = Number(servings);
  const perServingPreview = calculateRecipePerServing(
    ingredients,
    Number.isFinite(numericServings) ? numericServings : 0,
  );

  function handleAddIngredient(draft: SelectedFoodDraft) {
    setFormError(null);
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `ing-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    setIngredients((prev) => [
      ...prev,
      {
        localId: id,
        foodItemId: draft.catalogItem.id,
        name: draft.catalogItem.name,
        grams: draft.totalGrams,
        servingLabel: `${draft.quantity} × ${draft.servingLabel}`,
        caloriesPer100g: draft.catalogItem.caloriesPer100g,
        proteinPer100g: draft.catalogItem.proteinPer100g,
        carbsPer100g: draft.catalogItem.carbsPer100g,
        fatPer100g: draft.catalogItem.fatPer100g,
        fiberPer100g: draft.catalogItem.fiberPer100g ?? null,
      },
    ]);
  }

  async function handleSaveRecipe(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    const parsed = CreateCustomRecipePayloadSchema.safeParse({
      name: recipeName,
      servings: Number(servings),
      instructions: instructions.trim() || undefined,
      ingredients: ingredients.map((ing) => {
        const factor = ing.grams / 100;
        const round1 = (val: number) => Math.round(val * 10) / 10;
        return {
          foodItemId: ing.foodItemId,
          name: ing.name,
          grams: ing.grams,
          servingLabel: ing.servingLabel,
          calories: round1(ing.caloriesPer100g * factor),
          protein: round1(ing.proteinPer100g * factor),
          carbs: round1(ing.carbsPer100g * factor),
          fat: round1(ing.fatPer100g * factor),
          fiber:
            ing.fiberPer100g === null
              ? null
              : round1(ing.fiberPer100g * factor),
        };
      }),
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid recipe fields');
      return;
    }

    try {
      await createRecipeMutation.mutateAsync(parsed.data);
      setRecipeName('');
      setServings('2');
      setInstructions('');
      setIngredients([]);
      setCreateOpen(false);
      setStatusMessage('Custom recipe saved.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save recipe');
    }
  }

  async function handleLogOneServing(recipe: CustomRecipe) {
    setStatusMessage(null);
    setLogError(null);
    setLoggingRecipeId(recipe.id);
    try {
      await logMealMutation.mutateAsync({
        mealType: logSlot,
        timestamp: buildLocalDateTimestamp(selectedDate),
        foods: [
          {
            name: `${recipe.name} (Recipe)`,
            calories: recipe.caloriesPerServing,
            protein: recipe.proteinPerServing,
            carbs: recipe.carbsPerServing,
            fat: recipe.fatPerServing,
            fiber: recipe.fiberPerServing ?? null,
            servingSize: 1,
            servingUnit: 'serving',
          },
        ],
      });
      setStatusMessage(
        `Logged 1 serving of ${recipe.name} to ${formatMealTypeLabel(logSlot)}.`,
      );
    } catch (err) {
      setLogError(
        err instanceof Error ? err.message : 'Unable to log recipe serving',
      );
    } finally {
      setLoggingRecipeId(null);
    }
  }

  return (
    <div className="space-y-4">
      <SpecularCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold">Custom Recipes</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Save multi-ingredient dishes and log 1 serving in a single tap
              </p>
            </div>
          </div>
          <ActionButton
            type="button"
            variant={createOpen ? 'secondary' : 'primary'}
            onClick={() => setCreateOpen((prev) => !prev)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {createOpen ? 'Close Builder' : 'New Recipe'}
          </ActionButton>
        </div>

        {createOpen && (
          <form
            onSubmit={handleSaveRecipe}
            className="space-y-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3.5"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                maxLength={100}
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder="Recipe name (e.g., High-Protein Moong Chilla)"
                aria-label="Recipe name"
                className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] sm:col-span-2"
              />
              <input
                type="number"
                min="0.25"
                max="100"
                step="0.25"
                required
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                placeholder="Total servings"
                aria-label="Total servings"
                className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
              />
            </div>

            <textarea
              rows={2}
              maxLength={1000}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Preparation notes (optional)"
              aria-label="Recipe instructions"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Ingredients ({ingredients.length})
              </span>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => setSearchOpen(true)}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Ingredient
              </ActionButton>
            </div>

            {ingredients.length > 0 && (
              <ul className="space-y-1.5" aria-label="Recipe ingredients">
                {ingredients.map((ing) => (
                  <li
                    key={ing.localId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--text-primary)]">
                        {ing.name}
                      </p>
                      <p className="tabular-nums text-[var(--text-secondary)]">
                        {ing.grams}g ({ing.servingLabel})
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ingredient ${ing.name}`}
                      onClick={() =>
                        setIngredients((prev) =>
                          prev.filter((item) => item.localId !== ing.localId),
                        )
                      }
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--status-danger)] hover:bg-[var(--bg-elevated)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="rounded-xl bg-[var(--bg-surface)] p-3 text-xs">
              <p className="font-medium text-[var(--text-secondary)]">
                Per-Serving Estimate
              </p>
              <p className="tabular-nums mt-1 font-semibold text-[var(--text-primary)]">
                {perServingPreview.caloriesPerServing} kcal · P{' '}
                {perServingPreview.proteinPerServing}g · C{' '}
                {perServingPreview.carbsPerServing}g · F{' '}
                {perServingPreview.fatPerServing}g · Fiber{' '}
                {formatNullableNutrient(perServingPreview.fiberPerServing, 'g', 1)}
              </p>
            </div>

            {formError && (
              <p role="alert" className="text-xs text-[var(--status-danger)]">
                {formError}
              </p>
            )}

            <ActionButton
              type="submit"
              loading={createRecipeMutation.isPending}
            >
              Save Recipe
            </ActionButton>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
          <label
            htmlFor="recipe-log-slot"
            className="text-xs font-medium text-[var(--text-secondary)]"
          >
            1-Tap Log Target Slot
          </label>
          <select
            id="recipe-log-slot"
            value={logSlot}
            onChange={(e) => setLogSlot(e.target.value as MealType)}
            className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
          >
            {CANONICAL_MEAL_SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {formatMealTypeLabel(slot)}
              </option>
            ))}
          </select>
        </div>

        {statusMessage && (
          <p role="status" className="text-xs font-medium text-[var(--status-success)]">
            {statusMessage}
          </p>
        )}

        {logError && <ErrorBanner message={logError} />}
      </SpecularCard>

      {recipesQuery.isError && (
        <ErrorBanner
          message={recipesQuery.error.message}
          onRetry={() => recipesQuery.refetch()}
        />
      )}

      {recipesQuery.isLoading ? (
        <CardSkeleton lines={3} />
      ) : !recipesQuery.data || recipesQuery.data.length === 0 ? (
        <HonestEmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No custom recipes saved yet"
          description="Combine Indian or global catalog foods once and log a serving in one tap."
          action={
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(true)}
            >
              Create First Recipe
            </ActionButton>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {recipesQuery.data.map((recipe) => (
            <SpecularCard key={recipe.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold text-[var(--text-primary)]">
                    {recipe.name}
                  </h3>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <StatusBadge tone="neutral">
                      <span className="tabular-nums">{recipe.servings} servings</span>
                    </StatusBadge>
                    <StatusBadge tone="neutral">
                      <span className="tabular-nums">
                        {recipe.ingredients.length} ingredients
                      </span>
                    </StatusBadge>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Delete recipe ${recipe.name}`}
                  disabled={deleteRecipeMutation.isPending}
                  onClick={() => deleteRecipeMutation.mutate(recipe.id)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--status-danger)] hover:bg-[var(--bg-elevated)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="rounded-xl bg-[var(--bg-elevated)] p-3 text-xs">
                <p className="text-[var(--text-secondary)]">Per 1 serving</p>
                <p className="tabular-nums mt-1 font-semibold text-[var(--text-primary)]">
                  {Math.round(recipe.caloriesPerServing)} kcal · P{' '}
                  {recipe.proteinPerServing}g · C {recipe.carbsPerServing}g · F{' '}
                  {recipe.fatPerServing}g · Fiber{' '}
                  {formatNullableNutrient(recipe.fiberPerServing, 'g', 1)}
                </p>
              </div>

              <ActionButton
                type="button"
                variant="secondary"
                loading={loggingRecipeId === recipe.id}
                onClick={() => handleLogOneServing(recipe)}
                className="w-full"
              >
                Log 1 Serving ({formatMealTypeLabel(logSlot)})
              </ActionButton>
            </SpecularCard>
          ))}
        </div>
      )}

      <FoodSearchDrawer
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectFood={handleAddIngredient}
        actionLabel="Add Ingredient"
        title="Add Recipe Ingredient"
      />
    </div>
  );
}
