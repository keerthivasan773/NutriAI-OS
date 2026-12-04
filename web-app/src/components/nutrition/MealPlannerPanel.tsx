'use client';

import React, { useState } from 'react';
import { CalendarDays, CheckSquare, RefreshCw, ShoppingBag, Square } from 'lucide-react';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import { useCurrentMealPlanQuery, usePhase5Mutations } from '@/hooks/use-phase5';

export function MealPlannerPanel({ enabled }: { enabled: boolean }) {
  const [cuisinePreference, setCuisinePreference] = useState('PAN_INDIAN');
  const [maxCookingMinutes, setMaxCookingMinutes] = useState('30');
  const [selectedDayNum, setSelectedDayNum] = useState(1);
  const [subSlotId, setSubSlotId] = useState<string | null>(null);

  const planQuery = useCurrentMealPlanQuery(enabled);
  const mutations = usePhase5Mutations();

  const plan = planQuery.data?.plan ?? null;
  const activeDay =
    plan?.days.find((d) => d.dayNumber === selectedDayNum) ?? plan?.days[0] ?? null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await mutations.generateMealPlan.mutateAsync({
        days: 7,
        mealsPerDay: 4,
        cuisinePreference,
        maxCookingMinutes: Math.max(5, Math.min(180, Number(maxCookingMinutes) || 30)),
      });
      setSelectedDayNum(1);
    } catch {
      // Handled gracefully by mutations.generateMealPlan.isError banner
    }
  };

  return (
    <div className="space-y-4">
      <SpecularCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-base font-semibold">
                Weekly AI Meal Planner &amp; Groceries
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                7-day allergen-safe meal plan synced with your nutrition goals
              </p>
            </div>
          </div>
          {plan && (
            <StatusBadge tone="success">
              {plan.days.length}d · {Math.round(plan.targetCalories)} kcal target
            </StatusBadge>
          )}
        </div>

        <form onSubmit={handleGenerate} className="grid gap-2.5 sm:grid-cols-3">
          <select
            aria-label="Cuisine preference"
            value={cuisinePreference}
            onChange={(e) => setCuisinePreference(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
          >
            <option value="PAN_INDIAN">Pan-Indian</option>
            <option value="SOUTH_INDIAN">South Indian</option>
            <option value="NORTH_INDIAN">North Indian</option>
            <option value="GLOBAL">Global</option>
          </select>

          <input
            type="number"
            min={5}
            max={180}
            aria-label="Max cooking minutes"
            value={maxCookingMinutes}
            onChange={(e) => setMaxCookingMinutes(e.target.value)}
            placeholder="Max prep mins (30)"
            className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
          />

          <ActionButton
            type="submit"
            loading={mutations.generateMealPlan.isPending}
          >
            Generate 7-Day Plan
          </ActionButton>
        </form>

        {mutations.generateMealPlan.isError && (
          <ErrorBanner message={mutations.generateMealPlan.error.message} />
        )}
        {mutations.substituteMealSlot.isError && (
          <ErrorBanner message={mutations.substituteMealSlot.error.message} />
        )}
        {mutations.generateMealPlan.data?.allergenProfileIncomplete && (
          <p className="rounded-xl border border-[var(--status-warning)]/30 bg-[var(--status-warning)]/10 px-3 py-2 text-xs text-[var(--status-warning)]">
            Your onboarding allergy list is not set yet. Update Settings &rarr; Profile to enforce strict food allergen exclusions on future plans.
          </p>
        )}
        {planQuery.isError && (
          <ErrorBanner
            message={planQuery.error.message}
            onRetry={() => planQuery.refetch()}
          />
        )}

        {planQuery.isLoading ? (
          <CardSkeleton lines={4} />
        ) : !plan ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No weekly meal plan generated yet. Pick your preferred cuisine above to generate an allergen-safe 7-day plan and grocery list.
          </p>
        ) : (
          <div className="space-y-4">
            {plan.allergiesExcluded.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[var(--text-secondary)]">Strictly Excluded:</span>
                {plan.allergiesExcluded.map((a) => (
                  <StatusBadge key={a} tone="info">
                    No {a}
                  </StatusBadge>
                ))}
              </div>
            )}

            {/* Day selector pills */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {plan.days.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDayNum(d.dayNumber)}
                  className={`min-h-[44px] shrink-0 rounded-xl px-3 text-xs font-semibold transition ${
                    activeDay?.id === d.id
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  Day {d.dayNumber}
                </button>
              ))}
            </div>

            {activeDay && (
              <div className="space-y-2.5">
                <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                  Day {activeDay.dayNumber} Total: {Math.round(activeDay.totalCalories)} kcal · P{' '}
                  {Math.round(activeDay.totalProteinG)}g · C {Math.round(activeDay.totalCarbsG)}g · F{' '}
                  {Math.round(activeDay.totalFatG)}g
                </p>

                <div className="space-y-2">
                  {activeDay.slots.map((slot) => (
                    <div
                      key={slot.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                            {slot.slotType.replace(/_/g, ' ')}
                          </span>
                          {slot.isSubstituted && (
                            <StatusBadge tone="info">Swapped</StatusBadge>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          {slot.title}
                        </p>
                        <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                          {Math.round(slot.calories)} kcal · P {slot.proteinG}g · C {slot.carbsG}g · F{' '}
                          {slot.fatG}g{slot.prepMinutes ? ` · ${slot.prepMinutes}m prep` : ''}
                        </p>
                      </div>

                      <ActionButton
                        type="button"
                        variant="secondary"
                        loading={
                          mutations.substituteMealSlot.isPending &&
                          subSlotId === slot.id
                        }
                        onClick={async () => {
                          setSubSlotId(slot.id);
                          try {
                            await mutations.substituteMealSlot.mutateAsync({
                              slotId: slot.id,
                              reason: 'User swap request',
                            });
                          } catch {
                            // Rendered cleanly in ErrorBanner above
                          } finally {
                            setSubSlotId(null);
                          }
                        }}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Swap Meal
                      </ActionButton>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </SpecularCard>

      {/* Consolidated Checkable Grocery List */}
      {plan && (
        <SpecularCard className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-[var(--accent-primary)]" />
              <div>
                <h3 className="text-base font-semibold">Consolidated Grocery List</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Combined across all {plan.days.length} planned days
                </p>
              </div>
            </div>
            <StatusBadge tone="neutral">
              <span className="tabular-nums">
                {plan.groceryItems.filter((g) => g.isChecked).length}/{plan.groceryItems.length} checked
              </span>
            </StatusBadge>
          </div>

          {mutations.toggleGroceryItem.isError && (
            <ErrorBanner message={mutations.toggleGroceryItem.error.message} />
          )}

          <div className="space-y-1.5">
            {plan.groceryItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  mutations.toggleGroceryItem.mutate({
                    planId: plan.id,
                    itemId: item.id,
                    isChecked: !item.isChecked,
                  })
                }
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-sm transition hover:bg-[var(--bg-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  {item.isChecked ? (
                    <CheckSquare className="h-4 w-4 shrink-0 text-[var(--status-success)]" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                  )}
                  <span
                    className={
                      item.isChecked
                        ? 'text-[var(--text-muted)] line-through'
                        : 'text-[var(--text-primary)]'
                    }
                  >
                    {item.name}
                  </span>
                </span>
                <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                  {item.quantity} {item.unit}
                </span>
              </button>
            ))}
          </div>
        </SpecularCard>
      )}
    </div>
  );
}
