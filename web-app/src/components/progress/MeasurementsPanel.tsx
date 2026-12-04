'use client';

import React, { useState } from 'react';
import { Ruler, Trash2 } from 'lucide-react';
import {
  ActionButton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import type { MeasurementsProgressResponse } from '@/lib/contracts/api';
import {
  formatLengthFromCm,
  formatSignedLengthDeltaCm,
  type LengthDisplayUnit,
} from '@/lib/progress-math';
import { formatLocalDateYYYYMMDD } from '@/lib/utils';

interface MeasurementsPanelProps {
  data?: MeasurementsProgressResponse;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  lengthUnit: LengthDisplayUnit;
  onRetry: () => void;
  onLogMeasurement: (input: {
    measuredAt: string;
    lengthUnit: 'CM' | 'IN';
    waist?: number;
    chest?: number;
    shoulders?: number;
    arms?: number;
    thighs?: number;
    hips?: number;
    neck?: number;
    estimationMethod?: 'NAVY_TAPE';
  }) => Promise<void>;
  onDeleteMeasurement: (id: string) => Promise<void>;
  isSubmitting: boolean;
}

export function MeasurementsPanel({
  data,
  isLoading,
  isError,
  errorMessage,
  lengthUnit,
  onRetry,
  onLogMeasurement,
  onDeleteMeasurement,
  isSubmitting,
}: MeasurementsPanelProps) {
  const [measuredAt, setMeasuredAt] = useState(formatLocalDateYYYYMMDD());
  const [waist, setWaist] = useState('');
  const [chest, setChest] = useState('');
  const [shoulders, setShoulders] = useState('');
  const [arms, setArms] = useState('');
  const [thighs, setThighs] = useState('');
  const [hips, setHips] = useState('');
  const [neck, setNeck] = useState('');
  const [useNavyBf, setUseNavyBf] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parseOpt = (val: string) => {
      const n = Number(val);
      return val.trim() !== '' && Number.isFinite(n) && n > 0 ? n : undefined;
    };

    const payload = {
      measuredAt,
      lengthUnit: lengthUnit.toUpperCase() as 'CM' | 'IN',
      waist: parseOpt(waist),
      chest: parseOpt(chest),
      shoulders: parseOpt(shoulders),
      arms: parseOpt(arms),
      thighs: parseOpt(thighs),
      hips: parseOpt(hips),
      neck: parseOpt(neck),
      ...(useNavyBf ? { estimationMethod: 'NAVY_TAPE' as const } : {}),
    };

    if (
      payload.waist === undefined &&
      payload.chest === undefined &&
      payload.shoulders === undefined &&
      payload.arms === undefined &&
      payload.thighs === undefined &&
      payload.hips === undefined &&
      payload.neck === undefined
    ) {
      setFormError('Enter at least one body measurement before saving.');
      return;
    }

    try {
      await onLogMeasurement(payload);
      setWaist('');
      setChest('');
      setShoulders('');
      setArms('');
      setThighs('');
      setHips('');
      setNeck('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save measurements',
      );
    }
  };

  return (
    <SpecularCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Ruler className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="text-base font-semibold">Body Measurements</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Circumference deltas ({lengthUnit}) &amp; optional Navy Tape body-fat estimate
            </p>
          </div>
        </div>
        {data && (
          <StatusBadge tone={data.hasSufficientData ? 'success' : 'neutral'}>
            {data.count} check-in{data.count === 1 ? '' : 's'}
          </StatusBadge>
        )}
      </div>

      {isError && (
        <ErrorBanner
          message={errorMessage ?? 'Unable to load measurements'}
          onRetry={onRetry}
        />
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Date
            </label>
            <input
              type="date"
              value={measuredAt}
              onChange={(e) => setMeasuredAt(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm"
            />
          </div>
          {[
            ['Waist', waist, setWaist, lengthUnit === 'in' ? '32' : '82'],
            ['Chest', chest, setChest, lengthUnit === 'in' ? '40' : '102'],
            ['Shoulders', shoulders, setShoulders, lengthUnit === 'in' ? '46' : '117'],
            ['Arms', arms, setArms, lengthUnit === 'in' ? '14' : '36'],
            ['Thighs', thighs, setThighs, lengthUnit === 'in' ? '22' : '56'],
            ['Hips', hips, setHips, lengthUnit === 'in' ? '38' : '96'],
            ['Neck', neck, setNeck, lengthUnit === 'in' ? '15' : '38'],
          ].map(([label, val, setter, example]) => (
            <div key={String(label)}>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                {String(label)} ({lengthUnit})
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={val as string}
                onChange={(e) =>
                  (setter as React.Dispatch<React.SetStateAction<string>>)(
                    e.target.value,
                  )
                }
                placeholder={`e.g. ${String(example)}`}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm"
              />
            </div>
          ))}
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={useNavyBf}
            onChange={(e) => setUseNavyBf(e.target.checked)}
            className="h-4 w-4"
          />
          <span>Compute US Navy Tape body-fat estimate (requires waist &amp; neck)</span>
        </label>

        {formError && <ErrorBanner message={formError} />}

        <div className="flex justify-end">
          <ActionButton type="submit" loading={isSubmitting}>
            Save Measurement
          </ActionButton>
        </div>
      </form>

      {isLoading ? (
        <div className="skeleton-shimmer h-28 rounded-xl" />
      ) : !data?.latest ? (
        <p className="text-xs text-[var(--text-secondary)]">
          No body measurements recorded yet.
        </p>
      ) : (
        <div className="space-y-3">
          {data.items[0]?.disclaimer && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">
                {data.latest.estimatedBodyFatPct?.toFixed(1)}%
              </strong>{' '}
              — {data.items[0].disclaimer}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              ['Waist', data.latest.waistCm, data.deltasFromBaseline?.waistCm],
              ['Chest', data.latest.chestCm, data.deltasFromBaseline?.chestCm],
              ['Arms', data.latest.armsCm, data.deltasFromBaseline?.armsCm],
              ['Thighs', data.latest.thighsCm, data.deltasFromBaseline?.thighsCm],
            ].map(([name, val, delta]) => (
              <div key={String(name)} className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-xs text-[var(--text-secondary)]">{String(name)}</p>
                <p className="tabular-nums mt-1 text-base font-bold">
                  {val != null ? formatLengthFromCm(Number(val), lengthUnit) : '--'}
                </p>
                <p className="tabular-nums text-[11px] text-[var(--text-muted)]">
                  Delta:{' '}
                  {delta != null
                    ? formatSignedLengthDeltaCm(Number(delta), lengthUnit)
                    : '--'}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            {data.items.slice(0, 4).map((item, idx) => {
              const dateLabel = item.measuredAt?.slice(0, 10) ?? 'Unknown date';
              return (
                <div
                  key={item.id ?? `${dateLabel}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2"
                >
                  <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                    {dateLabel} · Waist:{' '}
                    {item.waistCm != null
                      ? formatLengthFromCm(item.waistCm, lengthUnit)
                      : '--'}
                    {item.estimatedBodyFatPct != null
                      ? ` · ~${item.estimatedBodyFatPct}% BF`
                      : ''}
                  </p>
                  {item.id && (
                    <button
                      type="button"
                      onClick={() => onDeleteMeasurement(item.id!)}
                      aria-label={`Delete measurement ${dateLabel}`}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--status-danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </SpecularCard>
  );
}
