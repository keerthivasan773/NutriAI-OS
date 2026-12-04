'use client';

import React, { useState } from 'react';
import { Camera, ShieldCheck, Trash2 } from 'lucide-react';
import {
  ActionButton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import type {
  ProgressPhotoAngle,
  ProgressPhotoItem,
} from '@/lib/contracts/api';
import {
  formatDayGapLabel,
  validatePhotoClientPreflight,
} from '@/lib/progress-math';
import { formatLocalDateYYYYMMDD } from '@/lib/utils';

interface ProgressPhotosPanelProps {
  items: ProgressPhotoItem[];
  angleFilter: ProgressPhotoAngle | undefined;
  onChangeAngleFilter: (angle: ProgressPhotoAngle | undefined) => void;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  onUploadPhoto: (input: {
    file: File;
    angle: ProgressPhotoAngle;
    takenDate: string;
    lightingNote?: string;
    isFastedMorning: boolean;
  }) => Promise<void>;
  onDeletePhoto: (id: string) => Promise<void>;
  isUploading: boolean;
}

export function ProgressPhotosPanel({
  items,
  angleFilter,
  onChangeAngleFilter,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  onUploadPhoto,
  onDeletePhoto,
  isUploading,
}: ProgressPhotosPanelProps) {
  const [uploadAngle, setUploadAngle] = useState<ProgressPhotoAngle>('FRONT');
  const [takenDate, setTakenDate] = useState(formatLocalDateYYYYMMDD());
  const [lightingNote, setLightingNote] = useState('');
  const [isFastedMorning, setIsFastedMorning] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [compareBeforeId, setCompareBeforeId] = useState<string>('');
  const [compareAfterId, setCompareAfterId] = useState<string>('');

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedFile) {
      setFormError('Select a JPEG, PNG, or WebP image file first.');
      return;
    }

    const preflight = validatePhotoClientPreflight(selectedFile);
    if (!preflight.ok) {
      setFormError(preflight.message);
      return;
    }

    try {
      await onUploadPhoto({
        file: selectedFile,
        angle: uploadAngle,
        takenDate,
        lightingNote: lightingNote.trim() || undefined,
        isFastedMorning,
      });
      setSelectedFile(null);
      setLightingNote('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to upload photo');
    }
  };

  const beforePhoto =
    items.find((p) => p.id === compareBeforeId) ??
    (items.length >= 2 ? items[items.length - 1] : undefined);
  const afterPhoto =
    items.find((p) => p.id === compareAfterId) ??
    (items.length >= 2 ? items[0] : undefined);

  return (
    <SpecularCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="text-base font-semibold">Progress Photo Timeline</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              EXIF/GPS stripped before private storage · short-lived signed URLs
            </p>
          </div>
        </div>
        <StatusBadge tone="info">
          <ShieldCheck className="mr-1 inline h-3 w-3" />
          Private Vault
        </StatusBadge>
      </div>

      {isError && (
        <ErrorBanner
          message={errorMessage ?? 'Unable to load progress photos'}
          onRetry={onRetry}
        />
      )}

      <form
        onSubmit={handleUpload}
        className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
      >
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Angle
            </label>
            <select
              aria-label="Photo angle"
              value={uploadAngle}
              onChange={(e) =>
                setUploadAngle(e.target.value as ProgressPhotoAngle)
              }
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            >
              <option value="FRONT">Front</option>
              <option value="SIDE">Side</option>
              <option value="BACK">Back</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Date Taken
            </label>
            <input
              type="date"
              value={takenDate}
              onChange={(e) => setTakenDate(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Condition / Lighting Note
            </label>
            <input
              type="text"
              placeholder="Natural daylight, neutral stance"
              value={lightingNote}
              onChange={(e) => setLightingNote(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="text-xs text-[var(--text-secondary)] file:mr-3 file:min-h-[44px] file:rounded-xl file:border file:border-[var(--border-subtle)] file:bg-[var(--bg-surface)] file:px-3 file:text-xs file:font-semibold"
          />

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={isFastedMorning}
              onChange={(e) => setIsFastedMorning(e.target.checked)}
              className="h-4 w-4"
            />
            <span>Morning fasted condition</span>
          </label>

          <ActionButton type="submit" loading={isUploading}>
            Upload Private Photo
          </ActionButton>
        </div>

        {formError && <ErrorBanner message={formError} />}
      </form>

      <div className="flex flex-wrap gap-1.5">
        {([undefined, 'FRONT', 'SIDE', 'BACK'] as const).map((ang) => (
          <button
            key={ang ?? 'ALL'}
            type="button"
            onClick={() => onChangeAngleFilter(ang)}
            className={`min-h-[44px] rounded-xl px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
              angleFilter === ang
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            {ang ?? 'All Angles'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="skeleton-shimmer h-36 rounded-xl" />
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-xs text-[var(--text-secondary)]">
          No private photos uploaded yet. Use consistent morning fasted
          conditions for honest visual comparisons (not direct BF% metrics).
        </p>
      ) : (
        <div className="space-y-4">
          {items.length >= 2 && beforePhoto && afterPhoto && (
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold">Side-by-Side Comparison</p>
                <span className="tabular-nums text-xs text-[var(--text-muted)]">
                  {formatDayGapLabel(beforePhoto.takenDate, afterPhoto.takenDate)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Before photo"
                  value={beforePhoto.id}
                  onChange={(e) => setCompareBeforeId(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
                >
                  {items.map((p) => (
                    <option key={p.id} value={p.id}>
                      Before: {p.takenDate} ({p.angle})
                    </option>
                  ))}
                </select>
                <select
                  aria-label="After photo"
                  value={afterPhoto.id}
                  onChange={(e) => setCompareAfterId(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
                >
                  {items.map((p) => (
                    <option key={p.id} value={p.id}>
                      After: {p.takenDate} ({p.angle})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[beforePhoto, afterPhoto].map((p, idx) => (
                  <div
                    key={`${p.id}-${idx}`}
                    className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.signedUrl}
                      alt={`${p.angle} progress on ${p.takenDate}`}
                      className="h-44 w-full object-cover"
                    />
                    <div className="p-2 text-[11px] text-[var(--text-secondary)]">
                      {p.takenDate} · {p.angle}
                      {p.isFastedMorning ? ' · Fasted' : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            {items.map((p) => (
              <div
                key={p.id}
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.signedUrl}
                  alt={`${p.angle} progress on ${p.takenDate}`}
                  className="h-40 w-full object-cover"
                />
                <div className="flex items-center justify-between gap-2 p-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">
                      {p.takenDate} · {p.angle}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {p.exifStripped ? 'EXIF stripped' : 'Private'}
                      {p.lightingNote ? ` · ${p.lightingNote}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePhoto(p.id)}
                    aria-label={`Delete photo ${p.takenDate}`}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--status-danger)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </SpecularCard>
  );
}
