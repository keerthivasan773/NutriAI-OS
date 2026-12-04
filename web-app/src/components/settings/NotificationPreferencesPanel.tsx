'use client';

import React, { useState } from 'react';
import { AlarmClock, Bell, BellOff, Check, Loader2, Moon, Send, Trash2, Volume2 } from 'lucide-react';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import {
  useNotificationPreferencesQuery,
  usePhase6Mutations,
  usePushSubscriptionsQuery,
  useVapidConfigQuery,
} from '@/hooks/use-phase6';
import type {
  NotificationPreference,
  SleepAlarmTone,
  TestDispatchResponse,
} from '@/lib/contracts/api';
import { playSleepAlarmTone } from '@/lib/audio/sleep-alarm-synth';

const COMMON_TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Singapore',
  'Australia/Sydney',
];

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function NotificationPreferencesInner({
  initialPrefs,
  vapidConfigured,
  vapidPublicKey,
  subscriptions,
  saveMessage,
  setSaveMessage,
  dispatchResult,
  setDispatchResult,
}: {
  initialPrefs: NotificationPreference;
  vapidConfigured: boolean;
  vapidPublicKey: string | null;
  subscriptions: Array<{
    id: string;
    endpointPreview: string;
    endpointHash: string;
    deviceLabel?: string | null;
    isActive: boolean;
    lastSentAt?: string | null;
    createdAt: string;
  }>;
  saveMessage: string | null;
  setSaveMessage: React.Dispatch<React.SetStateAction<string | null>>;
  dispatchResult: TestDispatchResponse | null;
  setDispatchResult: React.Dispatch<React.SetStateAction<TestDispatchResponse | null>>;
}) {
  const mutations = usePhase6Mutations();

  const [mealReminders, setMealReminders] = useState(initialPrefs.mealReminders);
  const [hydrationReminders, setHydrationReminders] = useState(
    initialPrefs.hydrationReminders,
  );
  const [workoutReminders, setWorkoutReminders] = useState(
    initialPrefs.workoutReminders,
  );
  const [weeklyReportAlert, setWeeklyReportAlert] = useState(
    initialPrefs.weeklyReportAlert,
  );
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(
    initialPrefs.quietHoursEnabled,
  );
  const [quietHoursStart, setQuietHoursStart] = useState(
    initialPrefs.quietHoursStart,
  );
  const [quietHoursEnd, setQuietHoursEnd] = useState(initialPrefs.quietHoursEnd);
  const [timezone, setTimezone] = useState(
    () =>
      initialPrefs.timezone ||
      (typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : 'UTC') ||
      'UTC',
  );
  const [sleepReminderEnabled, setSleepReminderEnabled] = useState(
    initialPrefs.sleepReminderEnabled ?? false,
  );
  const [sleepBedtime, setSleepBedtime] = useState(
    initialPrefs.sleepBedtime ?? '22:30',
  );
  const [wakeAlarmEnabled, setWakeAlarmEnabled] = useState(
    initialPrefs.wakeAlarmEnabled ?? false,
  );
  const [wakeAlarmTime, setWakeAlarmTime] = useState(
    initialPrefs.wakeAlarmTime ?? '06:30',
  );
  const [sleepAlarmTone, setSleepAlarmTone] = useState<SleepAlarmTone>(
    initialPrefs.sleepAlarmTone ?? 'GENTLE_CHIME',
  );
  const [snoozeMinutes, setSnoozeMinutes] = useState<number>(
    initialPrefs.snoozeMinutes ?? 10,
  );

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [permissionState, setPermissionState] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported',
  );

  const timezoneChoices = Array.from(
    new Set([
      timezone,
      typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : 'UTC',
      ...COMMON_TIMEZONES,
    ]),
  ).filter(Boolean);

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSaveMessage(null);
    setErrorMessage(null);
    try {
      await mutations.updateNotificationPreferences.mutateAsync({
        mealReminders,
        hydrationReminders,
        workoutReminders,
        weeklyReportAlert,
        quietHoursEnabled,
        quietHoursStart,
        quietHoursEnd,
        timezone,
        sleepReminderEnabled,
        sleepBedtime,
        wakeAlarmEnabled,
        wakeAlarmTime,
        sleepAlarmTone,
        snoozeMinutes,
      });
      setSaveMessage('Notification preferences & quiet hours saved.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to update notification preferences.',
      );
    }
  }

  async function handleEnableDevicePush() {
    setErrorMessage(null);
    setSaveMessage(null);
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      setErrorMessage('Web Push is not supported in this browser.');
      return;
    }
    if (!vapidConfigured || !vapidPublicKey) {
      setErrorMessage(
        'Server VAPID keys are not configured in this environment. Preferences remain active in In-App mode.',
      );
      return;
    }

    try {
      const perm = await Notification.requestPermission();
      setPermissionState(perm);
      if (perm !== 'granted') {
        setErrorMessage('Browser notification permission was not granted.');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const keyBytes = urlBase64ToUint8Array(vapidPublicKey);
      const applicationServerKey = new Uint8Array(keyBytes).buffer as ArrayBuffer;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
      const p256dh = sub.getKey('p256dh');
      const auth = sub.getKey('auth');
      if (!p256dh || !auth) {
        throw new Error('Browser did not return Web Push encryption keys');
      }
      await mutations.registerPushSubscription.mutateAsync({
        endpoint: sub.endpoint,
        keys: {
          p256dh: arrayBufferToBase64Url(p256dh),
          auth: arrayBufferToBase64Url(auth),
        },
        deviceLabel: 'Web Browser',
        userAgent: navigator.userAgent.slice(0, 240),
      });
      setSaveMessage('This device is subscribed to privacy-safe Web Push reminders.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to enable device push alerts.',
      );
    }
  }

  async function handleTestDispatch() {
    setErrorMessage(null);
    setDispatchResult(null);
    try {
      const res = await mutations.dispatchTestNotification.mutateAsync('TEST');
      setDispatchResult(res);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to trigger test notification.',
      );
    }
  }

  return (
    <div className="space-y-4">
      <SpecularCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-base font-semibold">Reminders &amp; Quiet Hours</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Privacy-preserving lock-screen alerts without personal nutrition or body metrics
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge tone={vapidConfigured ? 'success' : 'warning'}>
              {vapidConfigured ? 'VAPID Configured' : 'VAPID Unconfigured (Local Fallback)'}
            </StatusBadge>
            <StatusBadge tone={permissionState === 'granted' ? 'success' : 'neutral'}>
              Permission: {permissionState}
            </StatusBadge>
          </div>
        </div>

        <form onSubmit={handleSavePreferences} className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {[
              { label: 'Meal Logging Reminders', val: mealReminders, set: setMealReminders },
              {
                label: 'Hydration Reminders',
                val: hydrationReminders,
                set: setHydrationReminders,
              },
              {
                label: 'Workout Session Reminders',
                val: workoutReminders,
                set: setWorkoutReminders,
              },
              {
                label: 'Weekly Summary Alerts',
                val: weeklyReportAlert,
                set: setWeeklyReportAlert,
              },
            ].map((toggle) => (
              <label
                key={toggle.label}
                className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
              >
                <span>{toggle.label}</span>
                <input
                  type="checkbox"
                  checked={toggle.val}
                  onChange={(e) => toggle.set(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent-primary)]"
                />
              </label>
            ))}
          </div>

          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
              <span>Enable Quiet Hours Suppression</span>
              <input
                type="checkbox"
                checked={quietHoursEnabled}
                onChange={(e) => setQuietHoursEnabled(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-xs text-[var(--text-secondary)]">
                Quiet Start (24h)
                <input
                  type="time"
                  value={quietHoursStart}
                  onChange={(e) => setQuietHoursStart(e.target.value)}
                  className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
              <label className="space-y-1 text-xs text-[var(--text-secondary)]">
                Quiet End (24h)
                <input
                  type="time"
                  value={quietHoursEnd}
                  onChange={(e) => setQuietHoursEnd(e.target.value)}
                  className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
              <label className="space-y-1 text-xs text-[var(--text-secondary)]">
                Timezone
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  {timezoneChoices.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlarmClock className="h-4 w-4 text-[var(--accent-primary)]" />
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Daily Sleep &amp; Wake-Up Alarms
                </p>
              </div>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => playSleepAlarmTone(sleepAlarmTone)}
              >
                <Volume2 className="h-3.5 w-3.5" />
                Preview Sound
              </ActionButton>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <label className="flex min-h-[36px] cursor-pointer items-center justify-between text-xs font-medium text-[var(--text-primary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Moon className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Bedtime Reminder
                  </span>
                  <input
                    type="checkbox"
                    aria-label="Enable Sleep Bedtime Reminder"
                    checked={sleepReminderEnabled}
                    onChange={(e) => setSleepReminderEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                </label>
                <label className="block space-y-1 text-xs text-[var(--text-secondary)]">
                  Target Bedtime (24h)
                  <input
                    type="time"
                    value={sleepBedtime}
                    onChange={(e) => setSleepBedtime(e.target.value)}
                    className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </label>
              </div>

              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <label className="flex min-h-[36px] cursor-pointer items-center justify-between text-xs font-medium text-[var(--text-primary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <AlarmClock className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Morning Wake Alarm
                  </span>
                  <input
                    type="checkbox"
                    aria-label="Enable Morning Wake Alarm"
                    checked={wakeAlarmEnabled}
                    onChange={(e) => setWakeAlarmEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                </label>
                <label className="block space-y-1 text-xs text-[var(--text-secondary)]">
                  Wake-Up Time (24h)
                  <input
                    type="time"
                    value={wakeAlarmTime}
                    onChange={(e) => setWakeAlarmTime(e.target.value)}
                    className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </label>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs text-[var(--text-secondary)]">
                Alarm Tone
                <select
                  value={sleepAlarmTone}
                  onChange={(e) => setSleepAlarmTone(e.target.value as SleepAlarmTone)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="GENTLE_CHIME">Gentle Chime</option>
                  <option value="SOFT_BELL">Soft Bell</option>
                  <option value="VIBRATE_ONLY">Vibrate Only</option>
                </select>
              </label>

              <label className="space-y-1 text-xs text-[var(--text-secondary)]">
                Snooze Duration
                <select
                  value={snoozeMinutes}
                  onChange={(e) => setSnoozeMinutes(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value={5}>5 minutes</option>
                  <option value={10}>10 minutes</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <ActionButton
              type="submit"
              disabled={mutations.updateNotificationPreferences.isPending}
            >
              {mutations.updateNotificationPreferences.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Save Preferences
            </ActionButton>
            <ActionButton
              type="button"
              variant="secondary"
              disabled={!vapidConfigured || mutations.registerPushSubscription.isPending}
              onClick={handleEnableDevicePush}
            >
              {vapidConfigured ? (
                <Bell className="h-4 w-4" />
              ) : (
                <BellOff className="h-4 w-4" />
              )}
              Subscribe This Device
            </ActionButton>
            <ActionButton
              type="button"
              variant="secondary"
              disabled={mutations.dispatchTestNotification.isPending}
              onClick={handleTestDispatch}
            >
              <Send className="h-4 w-4" />
              Send Test Notification
            </ActionButton>
          </div>
        </form>

        {saveMessage && (
          <p role="status" className="text-xs font-medium text-[var(--status-success)]">
            {saveMessage}
          </p>
        )}
        {errorMessage && <ErrorBanner message={errorMessage} />}
        {dispatchResult && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">
              {dispatchResult.suppressedByQuietHours
                ? 'Quiet Hours Active'
                : dispatchResult.mode}
              :
            </span>{' '}
            {dispatchResult.message}
          </div>
        )}
      </SpecularCard>

      <SpecularCard className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Registered Devices</h3>
          <StatusBadge tone="neutral">{subscriptions.length} active</StatusBadge>
        </div>
        {subscriptions.length > 0 ? (
          <div className="space-y-2">
            {subscriptions.map((sub) => (
              <div
                key={sub.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--text-primary)]">
                    {sub.deviceLabel || 'Web Push Endpoint'}
                  </p>
                  <p className="truncate text-[var(--text-secondary)]">
                    {sub.endpointPreview}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Remove device subscription"
                  onClick={() => mutations.deletePushSubscription.mutate(sub.id)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--status-danger)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--text-secondary)]">
            No browser push endpoints subscribed yet.
          </p>
        )}
      </SpecularCard>
    </div>
  );
}

export function NotificationPreferencesPanel({ enabled }: { enabled: boolean }) {
  const vapidQuery = useVapidConfigQuery(enabled);
  const prefsQuery = useNotificationPreferencesQuery(enabled);
  const subsQuery = usePushSubscriptionsQuery(enabled);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [dispatchResult, setDispatchResult] = useState<TestDispatchResponse | null>(
    null,
  );

  if (!enabled) return null;

  if (prefsQuery.isLoading || vapidQuery.isLoading) {
    return <CardSkeleton lines={4} />;
  }

  if (prefsQuery.isError) {
    return (
      <ErrorBanner
        message={prefsQuery.error.message}
        onRetry={() => prefsQuery.refetch()}
      />
    );
  }

  if (!prefsQuery.data) return null;

  const pushConfigured = Boolean(
    vapidQuery.data?.configured || prefsQuery.data?.vapidConfigured,
  );

  return (
    <NotificationPreferencesInner
      key={prefsQuery.data.updatedAt ?? prefsQuery.data.id}
      initialPrefs={prefsQuery.data}
      vapidConfigured={pushConfigured}
      vapidPublicKey={vapidQuery.data?.publicKey ?? null}
      subscriptions={subsQuery.data?.subscriptions ?? []}
      saveMessage={saveMessage}
      setSaveMessage={setSaveMessage}
      dispatchResult={dispatchResult}
      setDispatchResult={setDispatchResult}
    />
  );
}
