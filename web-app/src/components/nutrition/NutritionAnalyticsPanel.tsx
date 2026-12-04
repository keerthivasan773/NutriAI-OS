'use client';

import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useNutritionAnalytics } from '@/hooks/use-nutrition';
import { formatNullableNutrient } from '@/lib/nutrition-math';
import { cn } from '@/lib/utils';
import {
  CardSkeleton,
  ErrorBanner,
  HonestEmptyState,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';

export interface NutritionAnalyticsPanelProps {
  enabled?: boolean;
}

export function NutritionAnalyticsPanel({
  enabled = true,
}: NutritionAnalyticsPanelProps) {
  const [range, setRange] = useState<'7d' | '30d'>('7d');
  const analyticsQuery = useNutritionAnalytics(range, enabled);

  const data = analyticsQuery.data;
  const hasSufficientData = Boolean(
    data &&
      data.hasSufficientData &&
      !data.insufficientData &&
      data.daysLogged >= 2,
  );

  const series = data?.dailySeries ?? [];
  const targetCalories = data?.goals?.calories ?? 2000;
  const maxCalories = Math.max(
    targetCalories,
    ...series.map((day) => day.calories),
    1,
  );

  return (
    <div className="space-y-4">
      <SpecularCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3
              className="h-5 w-5 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold">Nutrition Trends</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Aggregated strictly from your logged meals and goals
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Analytics range"
            className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1"
          >
            {(['7d', '30d'] as const).map((option) => {
              const active = range === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRange(option)}
                  className={cn(
                    'min-h-[44px] rounded-lg px-3.5 text-xs font-semibold uppercase transition-colors',
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>
      </SpecularCard>

      {analyticsQuery.isError && (
        <ErrorBanner
          message={analyticsQuery.error.message}
          onRetry={() => analyticsQuery.refetch()}
        />
      )}

      {analyticsQuery.isLoading ? (
        <CardSkeleton lines={4} />
      ) : !hasSufficientData ? (
        <HonestEmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="Log at least 2 days of meals to unlock 7d/30d trends"
          description={
            data?.message ??
            `Currently ${data?.daysLogged ?? 0} logged ${
              data?.daysLogged === 1 ? 'day' : 'days'
            } in this ${range} window. NutriAI OS withholds adherence scores and trend averages until real multi-day data exists.`
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <SpecularCard className="space-y-1 p-3.5">
              <p className="text-xs text-[var(--text-secondary)]">Calorie Adherence</p>
              <p className="tabular-nums text-xl font-bold text-[var(--accent-primary)]">
                {data?.adherencePct !== null && data?.adherencePct !== undefined
                  ? `${Math.round(data.adherencePct)}%`
                  : '--'}
              </p>
              <p className="tabular-nums text-[11px] text-[var(--text-muted)]">
                {data?.daysLogged} logged days
              </p>
            </SpecularCard>

            <SpecularCard className="space-y-1 p-3.5">
              <p className="text-xs text-[var(--text-secondary)]">Protein Consistency</p>
              <p className="tabular-nums text-xl font-bold text-[var(--text-primary)]">
                {data?.proteinConsistencyPct !== null &&
                data?.proteinConsistencyPct !== undefined
                  ? `${Math.round(data.proteinConsistencyPct)}%`
                  : '--'}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Days hitting target</p>
            </SpecularCard>

            <SpecularCard className="space-y-1 p-3.5">
              <p className="text-xs text-[var(--text-secondary)]">Avg Calories</p>
              <p className="tabular-nums text-xl font-bold text-[var(--text-primary)]">
                {data?.averages?.calories !== null &&
                data?.averages?.calories !== undefined
                  ? `${Math.round(data.averages.calories)} kcal`
                  : '--'}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Logged days only</p>
            </SpecularCard>

            <SpecularCard className="space-y-1 p-3.5">
              <p className="text-xs text-[var(--text-secondary)]">Avg Protein / Fiber</p>
              <p className="tabular-nums text-xl font-bold text-[var(--text-primary)]">
                {formatNullableNutrient(data?.averages?.protein ?? null, 'g', 0)}
              </p>
              <p className="tabular-nums text-[11px] text-[var(--text-muted)]">
                Fiber: {formatNullableNutrient(data?.averages?.fiber ?? null, 'g', 0)}
              </p>
            </SpecularCard>
          </div>

          <SpecularCard className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Daily Calorie Intake ({range})</h3>
              <StatusBadge tone="neutral">
                <span className="tabular-nums">Target {Math.round(targetCalories)} kcal</span>
              </StatusBadge>
            </div>

            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${Math.max(series.length * 32, 224)} 140`}
                className="h-40 w-full"
                role="img"
                aria-label={`Daily calories bar chart for ${range}`}
              >
                {(() => {
                  const chartWidth = Math.max(series.length * 32, 224);
                  const targetY = 112 - (targetCalories / maxCalories) * 96;
                  return (
                    <>
                      <line
                        x1="0"
                        y1={targetY}
                        x2={chartWidth}
                        y2={targetY}
                        stroke="var(--text-muted)"
                        strokeDasharray="4 4"
                        strokeWidth="1"
                      />
                      {series.map((day, idx) => {
                        const slotWidth = chartWidth / series.length;
                        const barWidth = Math.max(6, slotWidth * 0.56);
                        const barHeight =
                          day.calories > 0
                            ? Math.max(4, (day.calories / maxCalories) * 96)
                            : 0;
                        const x = idx * slotWidth + (slotWidth - barWidth) / 2;
                        const y = 112 - barHeight;
                        const shortLabel = day.date.slice(5);

                        return (
                          <g key={day.date}>
                            <rect
                              x={x}
                              y={y}
                              width={barWidth}
                              height={barHeight}
                              rx={4}
                              fill={
                                day.calories > targetCalories * 1.15
                                  ? 'var(--status-warning)'
                                  : 'var(--accent-primary)'
                              }
                            />
                            {(series.length <= 10 || idx % 5 === 0) && (
                              <text
                                x={x + barWidth / 2}
                                y={132}
                                textAnchor="middle"
                                fontSize="9"
                                fill="var(--text-secondary)"
                              >
                                {shortLabel}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
            </div>

            {data?.macroSplitPct && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-xs">
                <span className="text-[var(--text-secondary)]">Average Macro Split</span>
                <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                  P {data.macroSplitPct.protein}% · C {data.macroSplitPct.carbs}% · F{' '}
                  {data.macroSplitPct.fat}%
                </span>
              </div>
            )}
          </SpecularCard>
        </>
      )}
    </div>
  );
}
