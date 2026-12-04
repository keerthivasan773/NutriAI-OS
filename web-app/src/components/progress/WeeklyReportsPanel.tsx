'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Dumbbell,
  FileText,
  Flame,
  Info,
  Printer,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import {
  AnimatedCount,
  RadialProgressRing,
  SparklineTrend,
  StaggerGroup,
} from '@/components/ui/motion-primitives';
import {
  usePhase5Mutations,
  useWeeklyReportDetailQuery,
  useWeeklyReportsQuery,
} from '@/hooks/use-phase5';

export function WeeklyReportsPanel({ enabled }: { enabled: boolean }) {
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  const reportsQuery = useWeeklyReportsQuery(enabled);
  const { generateWeeklyReport } = usePhase5Mutations();

  const items = useMemo(
    () => reportsQuery.data?.items ?? [],
    [reportsQuery.data?.items],
  );

  const activeReportId = useMemo(() => {
    if (selectedReportId && items.some((r) => r.id === selectedReportId)) {
      return selectedReportId;
    }
    return items[0]?.id ?? null;
  }, [items, selectedReportId]);

  const activeSummary = useMemo(
    () => items.find((r) => r.id === activeReportId) ?? null,
    [items, activeReportId],
  );

  const detailQuery = useWeeklyReportDetailQuery(
    activeReportId,
    enabled && Boolean(activeReportId),
  );

  const detail = detailQuery.data;
  const rep = detail?.report ?? activeSummary;
  const weightUnitLabel = detail?.units.displayWeightLabel ?? 'kg';
  const weightFactor = detail?.units.kgToDisplayFactor ?? 1;

  const weightPoints = (detail?.series.weights ?? []).map((w) =>
    Number((w.weightKg * weightFactor).toFixed(1)),
  );
  const stepPoints = (detail?.series.steps ?? []).map((s) => s.steps);

  const formatWeight = (kg: number | null | undefined) =>
    kg === null || kg === undefined
      ? '--'
      : `${(kg * weightFactor).toFixed(1)} ${weightUnitLabel}`;

  const handleGenerate = async () => {
    const res = await generateWeeklyReport.mutateAsync(undefined);
    if (res?.report?.id) {
      setSelectedReportId(res.report.id);
    }
  };

  return (
    <SpecularCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="text-base font-semibold">Weekly Coaching Reports</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Interactive 7-day nutrition, training, steps &amp; recovery review
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {rep && (
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              Print View
            </ActionButton>
          )}
          <ActionButton
            type="button"
            loading={generateWeeklyReport.isPending}
            onClick={() => void handleGenerate()}
          >
            Generate Current Week
          </ActionButton>
        </div>
      </div>

      {reportsQuery.isError && (
        <ErrorBanner
          message={reportsQuery.error.message}
          onRetry={() => reportsQuery.refetch()}
        />
      )}
      {generateWeeklyReport.isError && (
        <ErrorBanner message={generateWeeklyReport.error.message} />
      )}

      {reportsQuery.isLoading ? (
        <CardSkeleton lines={4} />
      ) : items.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)]">
          No weekly coaching reports generated yet. Tap &ldquo;Generate Current Week&rdquo; above to view your full 7-day interactive coaching review in-app.
        </p>
      ) : (
        <div className="space-y-4">
          {items.length > 1 && (
            <div
              className="no-print flex flex-wrap gap-2"
              role="tablist"
              aria-label="Select weekly coaching report period"
            >
              {items.map((item) => {
                const isSelected = item.id === activeReportId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedReportId(item.id)}
                    className={`btn-tactile tabular-nums min-h-[44px] rounded-xl border px-3 text-xs font-medium ${
                      isSelected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.weekStartDate} – {item.weekEndDate}
                  </button>
                );
              })}
            </div>
          )}

          {rep && (
            <div
              key={rep.id}
              data-testid="weekly-report-canvas"
              className="motion-enter space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4"
            >
              {/* Report Header */}
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <p className="tabular-nums text-base font-bold text-[var(--text-primary)]">
                    Week of {rep.weekStartDate} to {rep.weekEndDate}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {rep.transformationStatus
                      ? `Transformation Status: ${rep.transformationStatus.replace(/_/g, ' ')}`
                      : '7-Day Coaching Synthesis'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge tone={rep.hasSufficientData ? 'success' : 'neutral'}>
                    {rep.hasSufficientData ? 'Verified Week' : 'Partial Week'}
                  </StatusBadge>
                  <StatusBadge tone={rep.generatedByAi ? 'info' : 'neutral'}>
                    <Sparkles className="h-3 w-3" />
                    {rep.generatedByAi ? 'AI Synthesized' : 'Deterministic'}
                  </StatusBadge>
                </div>
              </div>

              {/* Executive Summary */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Executive Summary
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                  {rep.executiveSummary}
                </p>
              </div>

              {/* Animated Motion Graphics: Gauges */}
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <RadialProgressRing
                  size={72}
                  strokeWidth={7}
                  value={rep.calorieAdherencePct}
                  max={100}
                  color="var(--accent-primary)"
                  label="Adherence (Est.)"
                  centerValue={
                    rep.calorieAdherencePct !== null
                      ? `${Math.round(rep.calorieAdherencePct)}%`
                      : '--'
                  }
                />
                <RadialProgressRing
                  size={72}
                  strokeWidth={7}
                  value={rep.habitCompletionPct}
                  max={100}
                  color="var(--status-info)"
                  label="Habits (Measured)"
                  centerValue={
                    rep.habitCompletionPct !== null
                      ? `${Math.round(rep.habitCompletionPct)}%`
                      : '--'
                  }
                />
                <RadialProgressRing
                  size={72}
                  strokeWidth={7}
                  value={rep.avgReadinessScore}
                  max={100}
                  color="var(--status-success)"
                  label="Readiness (Avg)"
                  centerValue={
                    rep.avgReadinessScore !== null
                      ? `${Math.round(rep.avgReadinessScore)}`
                      : '--'
                  }
                />
              </div>

              {/* Section Grids: Measured Logs vs Algorithmic Estimates */}
              <StaggerGroup className="grid gap-3 sm:grid-cols-2">
                {/* Measured User Logs */}
                <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <Flame className="h-4 w-4 text-[var(--accent-primary)]" />
                      Nutrition &amp; Weight
                    </span>
                    <StatusBadge tone="success">Measured Logs</StatusBadge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-[var(--text-secondary)]">Avg Intake</p>
                      <p className="tabular-nums text-sm font-bold">
                        {rep.avgCalories !== null ? (
                          <AnimatedCount value={rep.avgCalories} suffix=" kcal" />
                        ) : (
                          '--'
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Avg Protein</p>
                      <p className="tabular-nums text-sm font-bold">
                        {rep.avgProteinG !== null ? (
                          <AnimatedCount value={rep.avgProteinG} decimals={1} suffix=" g" />
                        ) : (
                          '--'
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Weight Window</p>
                      <p className="tabular-nums font-semibold">
                        {formatWeight(rep.weightStartKg)} → {formatWeight(rep.weightEndKg)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Weight Delta</p>
                      <p className="tabular-nums font-semibold">
                        {rep.weightDeltaKg !== null
                          ? `${rep.weightDeltaKg >= 0 ? '+' : ''}${(
                              rep.weightDeltaKg * weightFactor
                            ).toFixed(2)} ${weightUnitLabel}`
                          : '< 2 weigh-ins'}
                      </p>
                    </div>
                  </div>
                  {weightPoints.length >= 2 && (
                    <div className="pt-1">
                      <p className="mb-1 text-[11px] text-[var(--text-muted)]">
                        7-Day Weight Curve ({weightUnitLabel})
                      </p>
                      <SparklineTrend
                        points={weightPoints}
                        color="var(--accent-primary)"
                        ariaLabel="Weekly weight trend curve"
                      />
                    </div>
                  )}
                </div>

                {/* Training, Steps & Estimates */}
                <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <Dumbbell className="h-4 w-4 text-[var(--status-info)]" />
                      Training &amp; Estimates
                    </span>
                    <StatusBadge tone="warning">Includes Estimates</StatusBadge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-[var(--text-secondary)]">Workouts Completed</p>
                      <p className="tabular-nums text-sm font-bold">
                        <AnimatedCount value={rep.workoutsCompleted} /> sessions
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Total Volume</p>
                      <p className="tabular-nums text-sm font-bold">
                        <AnimatedCount
                          value={Math.round(
                            (detail?.sections.training.totalVolumeKg ??
                              rep.factsUsed?.totalVolumeKg ??
                              0) * weightFactor,
                          )}
                          suffix={` ${weightUnitLabel}`}
                        />
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Avg Daily Steps</p>
                      <p className="tabular-nums font-semibold">
                        {rep.avgSteps !== null ? (
                          <AnimatedCount value={rep.avgSteps} />
                        ) : (
                          '--'
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--text-secondary)]">Est. Burn / Cardio</p>
                      <p className="tabular-nums font-semibold">
                        {detail?.estimates
                          ? `${
                              detail.estimates.estimatedWorkoutBurnKcal +
                              detail.estimates.estimatedCardioBurnKcal
                            } kcal · ${rep.cardioMinutes}m`
                          : `${rep.cardioMinutes} min cardio`}
                      </p>
                    </div>
                  </div>
                  {stepPoints.length >= 2 && (
                    <div className="pt-1">
                      <p className="mb-1 text-[11px] text-[var(--text-muted)]">
                        Daily Steps Activity Curve
                      </p>
                      <SparklineTrend
                        points={stepPoints}
                        color="var(--status-info)"
                        ariaLabel="Weekly daily steps trend"
                      />
                    </div>
                  )}
                </div>
              </StaggerGroup>

              {/* PR Achievements */}
              {(detail?.sections.training.prsAchieved ?? rep.factsUsed?.prsAchieved ?? [])
                .length > 0 && (
                <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Personal Records Achieved
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      detail?.sections.training.prsAchieved ??
                      rep.factsUsed?.prsAchieved ??
                      []
                    ).map((pr, idx) => (
                      <StatusBadge key={idx} tone="info">
                        {pr}
                      </StatusBadge>
                    ))}
                  </div>
                </div>
              )}

              {/* Highlights & Focus Next Week */}
              <div className="grid gap-3 sm:grid-cols-2">
                {rep.highlights.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <CheckCircle2 className="h-4 w-4 text-[var(--status-success)]" />
                      Key Highlights
                    </h4>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--text-secondary)]">
                      {rep.highlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {rep.focusNextWeek.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <Target className="h-4 w-4 text-[var(--accent-primary)]" />
                      Focus Next Week
                    </h4>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--text-secondary)]">
                      {rep.focusNextWeek.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {detailQuery.isError && (
                <ErrorBanner
                  message={detailQuery.error.message}
                  onRetry={() => detailQuery.refetch()}
                />
              )}

              <div className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                <span>
                  {detail?.disclaimer ??
                    'Non-clinical coaching summary separating measured logs from algorithmic estimates (isClinicalDiagnostic: false).'}
                </span>
                <Activity className="ml-auto h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
              </div>
            </div>
          )}
        </div>
      )}
    </SpecularCard>
  );
}
