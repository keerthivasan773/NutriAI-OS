'use client';

import React, { useEffect, useState } from 'react';
import { FastForward, Pause, Play, Timer } from 'lucide-react';
import {
  computeRemainingSeconds,
  formatRestCountdown,
} from '@/lib/workout-math';

interface RestTimerBarProps {
  endsAtMs: number | null;
  pausedRemainingSec: number | null;
  label: string | null;
  onAdjustSeconds: (deltaSec: number) => void;
  onTogglePause: () => void;
  onSkip: () => void;
}

export function RestTimerBar({
  endsAtMs,
  pausedRemainingSec,
  label,
  onAdjustSeconds,
  onTogglePause,
  onSkip,
}: RestTimerBarProps) {
  const [liveRemainingSec, setLiveRemainingSec] = useState<number>(0);

  useEffect(() => {
    if (pausedRemainingSec !== null || !endsAtMs) {
      return;
    }

    const update = () => {
      setLiveRemainingSec(computeRemainingSeconds(endsAtMs, Date.now()));
    };
    const immediateTimer = window.setTimeout(update, 0);
    const intervalId = window.setInterval(update, 250);
    return () => {
      window.clearTimeout(immediateTimer);
      window.clearInterval(intervalId);
    };
  }, [endsAtMs, pausedRemainingSec]);

  if (!endsAtMs && pausedRemainingSec === null) {
    return null;
  }

  const remainingSec =
    pausedRemainingSec !== null ? pausedRemainingSec : liveRemainingSec;
  const isPaused = pausedRemainingSec !== null;
  const isFinished = !isPaused && remainingSec === 0;
  const ringRadius = 18;
  const ringCirc = 2 * Math.PI * ringRadius;
  const progressRatio = Math.min(1, Math.max(0, remainingSec / 180));
  const ringOffset = ringCirc * (1 - progressRatio);

  return (
    <div
      role="status"
      aria-live="polite"
      className="motion-pop sticky bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-30 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] p-3.5 shadow-lg md:bottom-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
            <svg viewBox="0 0 44 44" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
              <circle
                cx="22"
                cy="22"
                r={ringRadius}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="3"
              />
              <circle
                cx="22"
                cy="22"
                r={ringRadius}
                fill="none"
                stroke={isFinished ? 'var(--status-success)' : 'var(--accent-primary)'}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-[stroke-dashoffset] duration-300 ease-[var(--ease-out-quad)]"
              />
            </svg>
            <Timer className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-[var(--text-secondary)]">
              {label ? `Rest · ${label}` : 'Rest Timer'}
            </p>
            <p
              data-testid="rest-timer-countdown"
              className={`tabular-nums text-xl font-bold tracking-tight ${
                isFinished
                  ? 'text-[var(--status-success)]'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              {isFinished ? 'Ready!' : formatRestCountdown(remainingSec)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAdjustSeconds(-15)}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            -15s
          </button>
          <button
            type="button"
            onClick={() => onAdjustSeconds(15)}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            +15s
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            aria-label={isPaused ? 'Resume rest timer' : 'Pause rest timer'}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            {isPaused ? (
              <Play className="h-4 w-4" />
            ) : (
              <Pause className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="flex min-h-[44px] min-w-[44px] items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-primary-fg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            <FastForward className="h-3.5 w-3.5" />
            <span>Skip</span>
          </button>
        </div>
      </div>
    </div>
  );
}
