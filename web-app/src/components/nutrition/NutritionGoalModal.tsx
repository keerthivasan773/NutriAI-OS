'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  UpdateNutritionGoalsPayloadSchema,
  type NutritionGoalSummary,
} from '@/lib/contracts/api';
import { useUpdateNutritionGoalsMutation } from '@/hooks/use-nutrition';
import { ActionButton } from '@/components/ui/primitives';

export interface NutritionGoalModalProps {
  open: boolean;
  onClose: () => void;
  goals: NutritionGoalSummary;
  selectedDate: string;
}

interface InnerFormProps {
  goals: NutritionGoalSummary;
  selectedDate: string;
  onClose: () => void;
}

function NutritionGoalForm({ goals, selectedDate, onClose }: InnerFormProps) {
  const updateGoalsMutation = useUpdateNutritionGoalsMutation(selectedDate);

  const [calories, setCalories] = useState(String(Math.round(goals.calories)));
  const [protein, setProtein] = useState(String(Math.round(goals.protein)));
  const [carbohydrates, setCarbohydrates] = useState(
    String(Math.round(goals.carbohydrates)),
  );
  const [fat, setFat] = useState(String(Math.round(goals.fat)));
  const [fiber, setFiber] = useState(String(Math.round(goals.fiber)));
  const [water, setWater] = useState(String(Math.round(goals.water)));
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsed = UpdateNutritionGoalsPayloadSchema.safeParse({
      calories: Number(calories),
      protein: Number(protein),
      carbohydrates: Number(carbohydrates),
      fat: Number(fat),
      fiber: Number(fiber),
      water: Number(water),
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid nutrition goals');
      return;
    }

    try {
      await updateGoalsMutation.mutateAsync(parsed.data);
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to update nutrition targets',
      );
    }
  }

  const errorId = 'nutrition-goal-modal-error';

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="goal-calories"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Daily Calories (kcal)
          </label>
          <input
            id="goal-calories"
            type="number"
            min={1200}
            max={6000}
            required
            aria-describedby={formError ? errorId : undefined}
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="goal-protein"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Protein (g)
          </label>
          <input
            id="goal-protein"
            type="number"
            min={30}
            max={400}
            required
            aria-describedby={formError ? errorId : undefined}
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="goal-carbs"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Carbohydrates (g)
          </label>
          <input
            id="goal-carbs"
            type="number"
            min={20}
            max={800}
            required
            aria-describedby={formError ? errorId : undefined}
            value={carbohydrates}
            onChange={(e) => setCarbohydrates(e.target.value)}
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="goal-fat"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Fat (g)
          </label>
          <input
            id="goal-fat"
            type="number"
            min={20}
            max={300}
            required
            aria-describedby={formError ? errorId : undefined}
            value={fat}
            onChange={(e) => setFat(e.target.value)}
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="goal-fiber"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Fiber (g)
          </label>
          <input
            id="goal-fiber"
            type="number"
            min={5}
            max={100}
            required
            aria-describedby={formError ? errorId : undefined}
            value={fiber}
            onChange={(e) => setFiber(e.target.value)}
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="goal-water"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Water Target (ml)
          </label>
          <input
            id="goal-water"
            type="number"
            min={500}
            max={10000}
            required
            aria-describedby={formError ? errorId : undefined}
            value={water}
            onChange={(e) => setWater(e.target.value)}
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
          />
        </div>
      </div>

      {formError && (
        <p id={errorId} role="alert" className="text-xs text-[var(--status-danger)]">
          {formError}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <ActionButton type="button" variant="ghost" onClick={onClose}>
          Cancel
        </ActionButton>
        <ActionButton type="submit" loading={updateGoalsMutation.isPending}>
          Save Targets
        </ActionButton>
      </div>
    </form>
  );
}

export function NutritionGoalModal({
  open,
  onClose,
  goals,
  selectedDate,
}: NutritionGoalModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit nutrition targets"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-t-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Edit Daily Nutrition Targets
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Minimum safe calorie floors are enforced by your metabolic profile
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close goal modal"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <NutritionGoalForm
          key={`${goals.calories}-${goals.protein}-${goals.carbohydrates}-${goals.fat}-${goals.fiber}-${goals.water}`}
          goals={goals}
          selectedDate={selectedDate}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
