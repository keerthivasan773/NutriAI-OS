'use client';

import React, { useEffect, useState } from 'react';
import { ShieldAlert, Sparkles, X } from 'lucide-react';
import { ActionButton, ErrorBanner, StatusBadge } from '@/components/ui/primitives';
import { usePhase5Mutations } from '@/hooks/use-phase5';

interface WorkoutAssistDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function WorkoutAssistDrawer({ open, onClose }: WorkoutAssistDrawerProps) {
  const [mode, setMode] = useState<
    'SWAP_EXERCISE' | 'ADJUST_FATIGUE' | 'FORM_CUE' | 'PROGRESSION'
  >('ADJUST_FATIGUE');
  const [equipmentInput, setEquipmentInput] = useState('DUMBBELLS, BODYWEIGHT');
  const [notes, setNotes] = useState('');

  const { workoutAssist } = usePhase5Mutations();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const equipmentAvailable = equipmentInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      await workoutAssist.mutateAsync({
        mode,
        equipmentAvailable,
        notes: notes.trim() || undefined,
      });
    } catch {
      // Rendered cleanly via workoutAssist.isError banner
    }
  };

  const result = workoutAssist.data;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Workout Assistant"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[var(--accent-primary)]" />
            <h2 className="text-base font-bold">AI Workout Assistant</h2>
          </div>
          <button
            type="button"
            aria-label="Close AI Workout Assistant"
            onClick={onClose}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label
              htmlFor="workout-assist-mode"
              className="mb-1 block text-xs text-[var(--text-secondary)]"
            >
              Adaptation Mode
            </label>
            <select
              id="workout-assist-mode"
              value={mode}
              onChange={(e) =>
                setMode(
                  e.target.value as
                    | 'SWAP_EXERCISE'
                    | 'ADJUST_FATIGUE'
                    | 'FORM_CUE'
                    | 'PROGRESSION',
                )
              }
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
            >
              <option value="ADJUST_FATIGUE">Adjust for Fatigue / Readiness</option>
              <option value="SWAP_EXERCISE">Swap Exercise for Equipment</option>
              <option value="FORM_CUE">Technique &amp; Form Cues</option>
              <option value="PROGRESSION">Next-Session Progression</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="workout-assist-equipment"
              className="mb-1 block text-xs text-[var(--text-secondary)]"
            >
              Available Equipment
            </label>
            <input
              id="workout-assist-equipment"
              type="text"
              value={equipmentInput}
              onChange={(e) => setEquipmentInput(e.target.value)}
              placeholder="e.g. DUMBBELLS, BODYWEIGHT"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="workout-assist-notes"
              className="mb-1 block text-xs text-[var(--text-secondary)]"
            >
              Notes
            </label>
            <input
              id="workout-assist-notes"
              type="text"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. 45 min dumbbell-only today"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
            />
          </div>

          <ActionButton
            type="submit"
            loading={workoutAssist.isPending}
            className="w-full"
          >
            Generate Adaptation
          </ActionButton>
        </form>

        {workoutAssist.isError && (
          <div className="mt-3">
            <ErrorBanner message={workoutAssist.error.message} />
          </div>
        )}

        {result && (
          <div className="mt-4 space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{result.headline}</p>
              {result.recoveryCautionApplied && (
                <StatusBadge tone="warning">Recovery Guard Active</StatusBadge>
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)]">{result.guidance}</p>
            <p className="tabular-nums text-xs font-medium text-[var(--accent-primary)]">
              Suggested Movement: {result.recommendedSwap} · {result.adjustedSets} ×{' '}
              {result.adjustedRepRange} · Rest {result.restSeconds}s
            </p>
            {result.formCues.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--text-secondary)]">
                {result.formCues.map((cue, idx) => (
                  <li key={idx}>{cue}</li>
                ))}
              </ul>
            )}
            <p className="flex items-start gap-1.5 text-[11px] text-[var(--text-muted)]">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {result.safetyDisclaimer}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
