'use client';

import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlarmClock, BellRing, Check, Moon, Volume2, X } from 'lucide-react';
import { useSession } from '@/hooks/use-session';
import { useNotificationPreferencesQuery } from '@/hooks/use-phase6';
import { nutriApi } from '@/lib/api/client';
import { ActionButton, StatusBadge } from '@/components/ui/primitives';
import {
  computeSleepDurationHours,
  getTimezoneClockParts,
  playSleepAlarmTone,
  type SleepAlarmToneType,
} from '@/lib/audio/sleep-alarm-synth';

type ActiveAlarmKind = 'BEDTIME' | 'WAKE';

const SNOOZE_STORAGE_KEY = 'nutriai_alarm_snooze_until';

function buildAckKey(dateStr: string, kind: ActiveAlarmKind): string {
  return `nutriai_alarm_ack:${dateStr}:${kind}`;
}

export function SleepAlarmManager() {
  const { authenticated } = useSession();
  const prefsQuery = useNotificationPreferencesQuery(authenticated);
  const queryClient = useQueryClient();

  const [activeAlarm, setActiveAlarm] = useState<{
    kind: ActiveAlarmKind;
    scheduledTime: string;
    dateStr: string;
    tone: SleepAlarmToneType;
    snoozeMinutes: number;
  } | null>(null);

  const [sleepHoursInput, setSleepHoursInput] = useState('7.5');
  const [sleepQualityInput, setSleepQualityInput] = useState('4');
  const [savingSleep, setSavingSleep] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  const prefs = prefsQuery.data;

  useEffect(() => {
    if (!authenticated || !prefs) return;
    if (!prefs.sleepReminderEnabled && !prefs.wakeAlarmEnabled) return;

    const evaluateClock = () => {
      const now = new Date();
      const { hhmm, dateStr } = getTimezoneClockParts(prefs.timezone, now);
      const tone = (prefs.sleepAlarmTone ?? 'GENTLE_CHIME') as SleepAlarmToneType;
      const snoozeMinutes = prefs.snoozeMinutes ?? 10;

      const bedtime = prefs.sleepBedtime ?? '22:30';
      const wakeTime = prefs.wakeAlarmTime ?? '06:30';

      try {
        const snoozeRaw = window.localStorage.getItem(SNOOZE_STORAGE_KEY);
        if (snoozeRaw) {
          const parsed = JSON.parse(snoozeRaw) as {
            untilMs: number;
            kind: ActiveAlarmKind;
            scheduledTime: string;
          };
          if (
            typeof parsed.untilMs === 'number' &&
            now.getTime() >= parsed.untilMs &&
            now.getTime() - parsed.untilMs <= 3 * 60_000
          ) {
            window.localStorage.removeItem(SNOOZE_STORAGE_KEY);
            setSleepHoursInput(
              String(computeSleepDurationHours(bedtime, wakeTime)),
            );
            setActiveAlarm({
              kind: parsed.kind,
              scheduledTime: parsed.scheduledTime,
              dateStr,
              tone,
              snoozeMinutes,
            });
            playSleepAlarmTone(tone);
            return;
          }
        }
      } catch {
        // Ignore storage read errors
      }

      const checkTrigger = (kind: ActiveAlarmKind, targetHHmm: string) => {
        if (hhmm !== targetHHmm) return false;
        try {
          if (window.localStorage.getItem(buildAckKey(dateStr, kind)) === '1') {
            return false;
          }
          window.localStorage.setItem(buildAckKey(dateStr, kind), '1');
        } catch {
          // Proceed in-memory if localStorage restricted
        }

        setSleepHoursInput(
          String(computeSleepDurationHours(bedtime, wakeTime)),
        );
        setSavedFeedback(null);
        setActiveAlarm({
          kind,
          scheduledTime: targetHHmm,
          dateStr,
          tone,
          snoozeMinutes,
        });
        playSleepAlarmTone(tone);
        return true;
      };

      if (prefs.wakeAlarmEnabled && checkTrigger('WAKE', wakeTime)) {
        return;
      }
      if (prefs.sleepReminderEnabled) {
        checkTrigger('BEDTIME', bedtime);
      }
    };

    evaluateClock();
    const intervalId = window.setInterval(evaluateClock, 15_000);
    return () => window.clearInterval(intervalId);
  }, [authenticated, prefs]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'NUTRIAI_ALARM_SNOOZE' && prefs) {
        const mins = prefs.snoozeMinutes ?? 10;
        try {
          window.localStorage.setItem(
            SNOOZE_STORAGE_KEY,
            JSON.stringify({
              untilMs: Date.now() + mins * 60_000,
              kind: 'WAKE',
              scheduledTime: prefs.wakeAlarmTime,
            }),
          );
        } catch {
          // ignore
        }
        setActiveAlarm(null);
      }
    };
    navigator.serviceWorker.addEventListener('message', handler);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handler);
    };
  }, [prefs]);

  if (!authenticated || !activeAlarm) {
    return null;
  }

  function handleDismiss() {
    setActiveAlarm(null);
  }

  function handleSnooze() {
    if (!activeAlarm) return;
    try {
      window.localStorage.setItem(
        SNOOZE_STORAGE_KEY,
        JSON.stringify({
          untilMs: Date.now() + activeAlarm.snoozeMinutes * 60_000,
          kind: activeAlarm.kind,
          scheduledTime: activeAlarm.scheduledTime,
        }),
      );
    } catch {
      // ignore
    }
    setActiveAlarm(null);
  }

  async function handleLogSleep(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAlarm) return;
    setSavingSleep(true);
    setSavedFeedback(null);
    const hours = Math.max(0.5, Math.min(24, Number(sleepHoursInput) || 7.5));
    const quality = Math.max(1, Math.min(5, Math.round(Number(sleepQualityInput) || 4)));

    try {
      await nutriApi.upsertRecoveryLog({
        date: activeAlarm.dateStr,
        sleepHours: hours,
        sleepQuality: quality,
        sorenessScore: 2,
        stressScore: 2,
        energyScore: quality,
        notes: 'Logged from wake-up alarm check-in',
      });
      void queryClient.invalidateQueries({ queryKey: ['recovery'] });
      setSavedFeedback(`Saved ${hours}h sleep recovery for ${activeAlarm.dateStr}.`);
      window.setTimeout(() => setActiveAlarm(null), 1200);
    } catch {
      setSavedFeedback('Unable to save sleep right now — retry on Progress.');
    } finally {
      setSavingSleep(false);
    }
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="sleep-alarm-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              {activeAlarm.kind === 'WAKE' ? (
                <AlarmClock className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </div>
            <div>
              <StatusBadge tone={activeAlarm.kind === 'WAKE' ? 'success' : 'info'}>
                {activeAlarm.scheduledTime}
              </StatusBadge>
              <h2
                id="sleep-alarm-modal-title"
                className="mt-1 text-base font-bold text-[var(--text-primary)]"
              >
                {activeAlarm.kind === 'WAKE'
                  ? 'Good Morning — Wake Alarm'
                  : 'Wind-Down Bedtime Reminder'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss sleep alarm"
            onClick={handleDismiss}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          {activeAlarm.kind === 'WAKE'
            ? 'Dismiss to start your day, snooze, or quickly log last night’s sleep into recovery readiness.'
            : 'Target bedtime reached — winding down now protects your sleep consistency & training recovery.'}
        </p>

        {activeAlarm.kind === 'WAKE' && (
          <form
            onSubmit={handleLogSleep}
            className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
          >
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <BellRing className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Quick Log Sleep ({activeAlarm.dateStr})
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1 text-xs text-[var(--text-secondary)]">
                Sleep Hours
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  max={24}
                  value={sleepHoursInput}
                  onChange={(e) => setSleepHoursInput(e.target.value)}
                  className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
              <label className="space-y-1 text-xs text-[var(--text-secondary)]">
                Quality (1–5)
                <select
                  value={sleepQualityInput}
                  onChange={(e) => setSleepQualityInput(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="5">5 — Great</option>
                  <option value="4">4 — Good</option>
                  <option value="3">3 — Fair</option>
                  <option value="2">2 — Light</option>
                  <option value="1">1 — Poor</option>
                </select>
              </label>
            </div>
            <ActionButton type="submit" loading={savingSleep} className="w-full">
              <Check className="h-4 w-4" />
              Log Sleep &amp; Dismiss
            </ActionButton>
          </form>
        )}

        {savedFeedback && (
          <p role="status" className="text-xs font-medium text-[var(--status-success)]">
            {savedFeedback}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <ActionButton
            type="button"
            variant="secondary"
            onClick={() => playSleepAlarmTone(activeAlarm.tone)}
          >
            <Volume2 className="h-4 w-4" />
            Replay Chime
          </ActionButton>
          <ActionButton
            type="button"
            variant="secondary"
            onClick={handleSnooze}
            className="flex-1"
          >
            Snooze (+{activeAlarm.snoozeMinutes}m)
          </ActionButton>
          <ActionButton
            type="button"
            variant="secondary"
            onClick={handleDismiss}
          >
            Dismiss
          </ActionButton>
        </div>
      </div>
    </div>
  );
}
