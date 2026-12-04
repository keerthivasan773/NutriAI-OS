'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ShieldAlert, Sparkles } from 'lucide-react';
import { nutriApi } from '@/lib/api/client';
import { useSession } from '@/hooks/use-session';
import { CoachWorkspace } from '@/components/coach/CoachWorkspace';
import {
  ActionButton,
  ErrorBanner,
  HonestEmptyState,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';

export default function AiCoachPage() {
  const { authenticated } = useSession();
  const [focus, setFocus] = useState('STRENGTH');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [notes, setNotes] = useState('');

  const statusQuery = useQuery({
    queryKey: ['ai', 'status'],
    queryFn: () => nutriApi.getAiStatus(),
    enabled: authenticated,
  });

  const coachMutation = useMutation({
    mutationFn: () =>
      nutriApi.generateWorkoutCoach({
        focus,
        durationMinutes: Number(durationMinutes) || 45,
        notes: notes.trim() || undefined,
      }),
  });

  if (!authenticated) {
    return (
      <HonestEmptyState
        icon={<Sparkles className="h-5 w-5" />}
        title="Sign in to talk with your AI Coach"
        description="Server-side AI inference runs exclusively behind authenticated API routes — provider keys are never exposed in the browser."
        action={
          <Link href="/login">
            <ActionButton>Sign In</ActionButton>
          </Link>
        }
      />
    );
  }

  const recommendation = coachMutation.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Coach</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Context-aware fitness &amp; nutrition guidance
          </p>
        </div>
        <StatusBadge tone={statusQuery.data?.isConfigured ? 'success' : 'warning'}>
          {statusQuery.data
            ? `${statusQuery.data.provider} (${statusQuery.data.model})`
            : 'Checking AI provider...'}
        </StatusBadge>
      </div>

      <CoachWorkspace enabled={authenticated} />

      <SpecularCard className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[var(--accent-primary)]" />
          <h2 className="text-base font-semibold">Live AI Workout Coach (Structured Routine)</h2>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Reads your recent sessions, workout goals, and personal records server-side via POST /api/v1/ai/workout/coach.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
          >
            <option value="STRENGTH">Strength</option>
            <option value="HYPERTROPHY">Muscle Gain (Hypertrophy)</option>
            <option value="FAT_LOSS">Conditioning / Fat Loss</option>
            <option value="GENERAL_FITNESS">General Fitness</option>
          </select>

          <input
            type="number"
            min="15"
            max="180"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
            placeholder="Duration (minutes)"
            className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
          />

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes (e.g., 30 min dumbbell only, shoulder warm-up)"
            className="sm:col-span-2 min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <ActionButton
          loading={coachMutation.isPending}
          onClick={() => coachMutation.mutate()}
        >
          <Sparkles className="h-4 w-4" />
          Generate Workout Recommendation
        </ActionButton>

        {coachMutation.isError && (
          <ErrorBanner message={coachMutation.error.message} />
        )}
      </SpecularCard>

      {recommendation && (
        <SpecularCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold">{recommendation.title}</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {recommendation.focus} · {recommendation.estimatedDurationMinutes} mins
              </p>
            </div>
            <StatusBadge tone="info">
              Confidence: {(recommendation.confidence * 100).toFixed(0)}%
            </StatusBadge>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">{recommendation.summary}</p>

          <div className="space-y-2">
            {recommendation.exercises.map((ex, idx) => (
              <div
                key={`${ex.name}-${idx}`}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <p className="text-sm font-semibold">{ex.name}</p>
                  <span className="tabular-nums text-xs font-medium text-[var(--accent-primary)]">
                    {ex.recommendedSets} × {ex.recommendedReps} · Rest {ex.restSeconds}s
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{ex.reasoning}</p>
              </div>
            ))}
          </div>

          {recommendation.safetyWarnings.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--status-warning)]/30 bg-[var(--status-warning)]/10 p-3 text-xs text-[var(--status-warning)]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1">
                {recommendation.safetyWarnings.map((warning, i) => (
                  <p key={i}>{warning}</p>
                ))}
              </div>
            </div>
          )}
        </SpecularCard>
      )}
    </div>
  );
}
