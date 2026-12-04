'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, ArrowLeftRight, ShieldCheck, X } from 'lucide-react';
import type { FoodSubstitute } from '@/lib/contracts/api';
import { useFoodSubstitutes } from '@/hooks/use-nutrition';
import {
  formatCuisineLabel,
  formatDietaryTagLabel,
  formatNullableNutrient,
} from '@/lib/nutrition-math';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  HonestEmptyState,
  StatusBadge,
} from '@/components/ui/primitives';

export interface SubstitutePanelProps {
  open: boolean;
  foodItemId: string | null;
  foodName: string;
  targetGrams?: number;
  onClose: () => void;
  onUseSwap: (swap: FoodSubstitute) => void;
}

export function SubstitutePanel({
  open,
  foodItemId,
  foodName,
  targetGrams,
  onClose,
  onUseSwap,
}: SubstitutePanelProps) {
  const subsQuery = useFoodSubstitutes(
    foodItemId,
    targetGrams,
    open && Boolean(foodItemId),
  );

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

  if (!open || !foodItemId) {
    return null;
  }

  const data = subsQuery.data;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Macro-matched swaps for ${foodName}`}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
    >
      <div className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ArrowLeftRight
                className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">
                Smart Swaps for {foodName}
              </h2>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Allergen-filtered &amp; macro-scaled to your profile
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close food substitutions"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {subsQuery.isLoading ? (
            <CardSkeleton lines={4} />
          ) : subsQuery.isError ? (
            <ErrorBanner
              message={subsQuery.error.message}
              onRetry={() => subsQuery.refetch()}
            />
          ) : (
            <>
              {(data?.allergenWarning || data?.allergenProfileIncomplete) && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-[var(--status-warning)]/40 bg-[var(--status-warning)]/12 p-3 text-xs text-[var(--status-warning)]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p className="leading-relaxed">
                    {data.allergenWarning ??
                      'Allergy profile is incomplete. Verify ingredient allergens before consuming.'}
                  </p>
                </div>
              )}

              {data?.appliedFilters && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <StatusBadge tone="success">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Profile Filtered
                  </StatusBadge>
                  {data.appliedFilters.excludedAllergens.map((allergen) => (
                    <StatusBadge key={allergen} tone="warning">
                      No {formatDietaryTagLabel(allergen)}
                    </StatusBadge>
                  ))}
                  {data.appliedFilters.dietaryPreferences.map((pref) => (
                    <StatusBadge key={pref} tone="neutral">
                      {formatDietaryTagLabel(pref)}
                    </StatusBadge>
                  ))}
                </div>
              )}

              {!data || data.substitutes.length === 0 ? (
                <HonestEmptyState
                  title="No safe macro-matched swaps found"
                  description="No catalog foods satisfied both your allergy/dietary profile and macro target range for this item."
                />
              ) : (
                <ul className="space-y-2.5" aria-label="Substitute options">
                  {data.substitutes.map((sub) => (
                    <li
                      key={sub.foodItem.id}
                      className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              {sub.foodItem.name}
                            </span>
                            <StatusBadge tone="neutral">
                              {formatCuisineLabel(sub.foodItem.cuisine)}
                            </StatusBadge>
                          </div>
                          {sub.foodItem.regionalName && (
                            <p className="text-xs text-[var(--text-secondary)]">
                              {sub.foodItem.regionalName}
                            </p>
                          )}
                        </div>
                        <span className="tabular-nums rounded-lg bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-primary)]">
                          {sub.recommendedGrams}g portion
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                        <div>
                          <span className="text-[var(--text-secondary)]">Calories</span>
                          <p className="tabular-nums font-semibold">
                            {Math.round(sub.calories)} kcal
                          </p>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)]">Protein</span>
                          <p className="tabular-nums font-semibold">{sub.protein}g</p>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)]">Carbs</span>
                          <p className="tabular-nums font-semibold">{sub.carbs}g</p>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)]">Fat</span>
                          <p className="tabular-nums font-semibold">{sub.fat}g</p>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)]">Fiber</span>
                          <p className="tabular-nums font-semibold">
                            {formatNullableNutrient(sub.fiber, 'g', 1)}
                          </p>
                        </div>
                      </div>

                      {sub.reason && (
                        <p className="text-xs text-[var(--text-secondary)]">
                          {sub.reason}
                        </p>
                      )}

                      <ActionButton
                        type="button"
                        onClick={() => {
                          onUseSwap(sub);
                          onClose();
                        }}
                        className="w-full sm:w-auto"
                      >
                        Use Swap
                      </ActionButton>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
