'use client';

import React from 'react';
import { Pencil, Target } from 'lucide-react';
import type { DailyNutritionResponse } from '@/lib/contracts/api';
import {
  calculateMacroSplitPct,
  formatNullableNutrient,
} from '@/lib/nutrition-math';
import {
  ActionButton,
  MetricProgressBar,
  SpecularCard,
} from '@/components/ui/primitives';
import { AnimatedCount } from '@/components/ui/motion-primitives';

export interface MacroRingSummaryProps {
  summary: DailyNutritionResponse['summary'];
  goals: DailyNutritionResponse['goals'];
  remaining?: DailyNutritionResponse['remaining'];
  onEditGoals: () => void;
}

export function MacroRingSummary({
  summary,
  goals,
  remaining,
  onEditGoals,
}: MacroRingSummaryProps) {
  const consumedCalories = Math.max(0, summary.totalCalories);
  const targetCalories = Math.max(1, goals.calories);
  const remainingCalories =
    remaining?.calories ?? Math.max(0, targetCalories - consumedCalories);
  const overCalories = Math.max(0, consumedCalories - targetCalories);

  const progressRatio = Math.min(1, consumedCalories / targetCalories);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const macroSplit = calculateMacroSplitPct({
    protein: summary.totalProtein,
    carbs: summary.totalCarbs,
    fat: summary.totalFat,
  });

  const fiberValue = summary.totalFiber ?? null;
  const fiberPct =
    fiberValue !== null && goals.fiber > 0
      ? Math.min(100, Math.max(0, (fiberValue / goals.fiber) * 100))
      : 0;

  return (
    <SpecularCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="text-base font-semibold">Daily Targets</h2>
        </div>
        <ActionButton
          type="button"
          variant="secondary"
          onClick={onEditGoals}
          className="px-3 text-xs"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit Targets
        </ActionButton>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="relative h-28 w-28 shrink-0">
            <svg
              viewBox="0 0 110 110"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label={`Calorie intake ${Math.round(consumedCalories)} of ${Math.round(targetCalories)} kcal`}
            >
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="var(--bg-elevated)"
                strokeWidth="10"
              />
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke={
                  overCalories > 0
                    ? 'var(--status-warning)'
                    : 'var(--accent-primary)'
                }
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-500 ease-[var(--ease-out-quint)]"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <AnimatedCount
                value={Math.round(overCalories > 0 ? overCalories : Math.max(0, remainingCalories))}
                className="text-lg font-bold leading-none text-[var(--text-primary)]"
              />
              <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                {overCalories > 0 ? 'Over' : 'Left'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-1">
            <div className="rounded-xl bg-[var(--bg-elevated)] px-3 py-2">
              <p className="text-[11px] text-[var(--text-secondary)]">Consumed</p>
              <p className="tabular-nums text-base font-bold text-[var(--text-primary)]">
                {Math.round(consumedCalories)} kcal
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] px-3 py-2">
              <p className="text-[11px] text-[var(--text-secondary)]">Target</p>
              <p className="tabular-nums text-base font-bold text-[var(--text-primary)]">
                {Math.round(targetCalories)} kcal
              </p>
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <MetricProgressBar
            label="Protein"
            value={summary.totalProtein}
            max={goals.protein}
            unit="g"
            colorClass="bg-[var(--accent-primary)]"
          />
          <MetricProgressBar
            label="Carbohydrates"
            value={summary.totalCarbs}
            max={goals.carbohydrates}
            unit="g"
            colorClass="bg-[var(--status-info)]"
          />
          <MetricProgressBar
            label="Fat"
            value={summary.totalFat}
            max={goals.fat}
            unit="g"
            colorClass="bg-[var(--status-warning)]"
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Fiber</span>
              <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                {formatNullableNutrient(fiberValue, 'g', 1)} / {Math.round(goals.fiber)}g
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              <div
                className="h-full w-full origin-left rounded-full bg-[var(--status-success)] transition-transform duration-500 ease-[var(--ease-out-quint)]"
                style={{ transform: `scaleX(${fiberPct / 100})` }}
              />
            </div>
            {fiberValue === null && (
              <p className="text-[11px] text-[var(--text-muted)]">
                Not tracked on unmeasured entries
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs">
        <span className="font-medium text-[var(--text-secondary)]">Macro Split</span>
        <span className="tabular-nums font-semibold text-[var(--text-primary)]">
          P {macroSplit.protein}% · C {macroSplit.carbs}% · F {macroSplit.fat}%
        </span>
      </div>
    </SpecularCard>
  );
}
