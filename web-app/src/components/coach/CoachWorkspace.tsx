'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Check,
  MessageSquarePlus,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import {
  useAiUsageQuery,
  useCoachThreadQuery,
  useCoachThreadsQuery,
  usePhase5Mutations,
  useTransformationSummary,
} from '@/hooks/use-phase5';

const QUICK_CHIPS = [
  'What should I eat for dinner?',
  'Adjust today’s workout',
  'Why did my weight plateau?',
];

export function CoachWorkspace({ enabled }: { enabled: boolean }) {
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [draftInput, setDraftInput] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [dictating, setDictating] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const messagesFeedRef = useRef<HTMLDivElement | null>(null);
  const [speechSupported] = useState(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    return Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition);
  });

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleToggleDictation = () => {
    if (dictating) {
      recognitionRef.current?.stop();
      setDictating(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        stop: () => void;
        onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        stop: () => void;
        onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setChatError('Browser voice dictation is unavailable here; type your message instead.');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript?.trim();
        if (text) {
          setDraftInput((prev) => (prev ? `${prev} ${text}` : text));
        }
      };
      rec.onerror = () => {
        setDictating(false);
        setChatError('Voice dictation interrupted or microphone permission denied.');
      };
      rec.onend = () => setDictating(false);
      recognitionRef.current = rec;
      setDictating(true);
      rec.start();
    } catch {
      setDictating(false);
    }
  };

  const summaryQuery = useTransformationSummary(enabled);
  const threadsQuery = useCoachThreadsQuery(enabled);
  const usageQuery = useAiUsageQuery(enabled);

  const effectiveThreadId =
    selectedThreadId ?? threadsQuery.data?.items[0]?.id ?? null;

  const activeThreadQuery = useCoachThreadQuery(effectiveThreadId, enabled);
  const mutations = usePhase5Mutations();
  const isSending =
    mutations.sendCoachMessage.isPending || mutations.createCoachThread.isPending;

  const messageCount = activeThreadQuery.data?.messages.length ?? 0;

  useEffect(() => {
    const feed = messagesFeedRef.current;
    if (!feed) return;
    feed.scrollTop = feed.scrollHeight;
  }, [effectiveThreadId, messageCount, isSending]);

  const handleSend = async (text?: string) => {
    const content = (text ?? draftInput).trim();
    if (!content) return;
    setChatError(null);

    try {
      if (!effectiveThreadId) {
        const res = await mutations.createCoachThread.mutateAsync({
          title: content.slice(0, 60),
          initialMessage: content,
        });
        setSelectedThreadId(res.thread.id);
      } else {
        await mutations.sendCoachMessage.mutateAsync({
          threadId: effectiveThreadId,
          content,
        });
      }
      if (!text) setDraftInput('');
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Unable to send message to AI Coach',
      );
    }
  };

  const handleNewThread = async () => {
    setChatError(null);
    try {
      const created = await mutations.createCoachThread.mutateAsync({
        title: `Coaching ${new Date().toLocaleDateString()}`,
      });
      setSelectedThreadId(created.thread.id);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Unable to create coach thread',
      );
    }
  };

  const summary = summaryQuery.data;
  const pendingAssessment =
    summary?.latestAssessment &&
    !summary.latestAssessment.appliedAt &&
    !summary.latestAssessment.dismissedAt &&
    summary.latestAssessment.recommendedCalorieDelta !== 0
      ? summary.latestAssessment
      : null;

  const quota = usageQuery.data?.quota;

  return (
    <div className="space-y-5">
      {/* Multi-Turn Context-Grounded AI Personal Coach (Module 9) */}
      <SpecularCard className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-base font-semibold">Context-Grounded AI Coach</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Cites your logged nutrition, workouts, weight &amp; recovery signals
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {quota && (
              <StatusBadge tone="neutral">
                <span className="tabular-nums">
                  {quota.remainingRequestsToday}/{quota.maxRequestsPerDay} {quota.planTier} left today
                </span>
              </StatusBadge>
            )}
            <ActionButton
              type="button"
              variant="secondary"
              loading={mutations.createCoachThread.isPending}
              onClick={handleNewThread}
            >
              <MessageSquarePlus className="h-4 w-4" />
              New Chat
            </ActionButton>
          </div>
        </div>

        {threadsQuery.isError && (
          <ErrorBanner
            message={threadsQuery.error.message}
            onRetry={() => threadsQuery.refetch()}
          />
        )}

        {/* Thread Switcher Pills */}
        {threadsQuery.data && threadsQuery.data.items.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&>*]:shrink-0">
            {threadsQuery.data.items.map((thread) => (
              <button
                key={thread.id}
                type="button"
                onClick={() => setSelectedThreadId(thread.id)}
                className={`min-h-[40px] shrink-0 rounded-xl border px-3 text-xs font-medium transition sm:min-h-[44px] ${
                  thread.id === effectiveThreadId
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {thread.title}
              </button>
            ))}
          </div>
        )}

        {/* Quick-Action Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&>*]:shrink-0 sm:flex-wrap">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isSending}
              onClick={() => handleSend(chip)}
              className="min-h-[40px] rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50 sm:min-h-[44px]"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Bounded Scrollable Messages Feed (never elongates the page as conversation grows) */}
        <div
          ref={messagesFeedRef}
          aria-label="Coach conversation messages"
          className="h-[min(46dvh,380px)] min-h-[220px] space-y-3 overflow-y-auto overscroll-contain rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
        >
          {activeThreadQuery.isError ? (
            <ErrorBanner
              message={activeThreadQuery.error.message}
              onRetry={() => activeThreadQuery.refetch()}
            />
          ) : activeThreadQuery.isLoading ? (
            <CardSkeleton lines={3} />
          ) : !activeThreadQuery.data || activeThreadQuery.data.messages.length === 0 ? (
            <div className="flex h-full items-center justify-center px-4 text-center">
              <p className="text-xs text-[var(--text-secondary)]">
                Tap a quick-action chip above or ask a question about your meals, workouts, or weight trend.
              </p>
            </div>
          ) : (
            activeThreadQuery.data.messages.map((msg) => (
              <div
                key={msg.id}
                className={`space-y-2 rounded-xl p-3 text-sm ${
                  msg.role === 'USER'
                    ? 'ml-6 bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                    : 'mr-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  {msg.role === 'USER' ? 'You' : 'ATHLONIX Coach'}
                </p>
                <p className="whitespace-pre-line">{msg.content}</p>

                {msg.structuredMeta?.contextCitations &&
                  msg.structuredMeta.contextCitations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.structuredMeta.contextCitations.map((c, idx) => (
                        <span
                          key={`${c.source}-${idx}`}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                        >
                          {c.source}: {c.summary}
                        </span>
                      ))}
                    </div>
                  )}

                {msg.structuredMeta?.estimates?.safetyDisclaimer && (
                  <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    {msg.structuredMeta.estimates.safetyDisclaimer}
                  </p>
                )}
              </div>
            ))
          )}

          {isSending && (
            <div className="mr-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-secondary)]">
              ATHLONIX Coach is thinking...
            </div>
          )}
        </div>

        {chatError && <ErrorBanner message={chatError} />}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="flex gap-2"
        >
          <button
            type="button"
            aria-label={dictating ? 'Stop voice dictation' : 'Start voice dictation'}
            title={
              speechSupported
                ? 'Dictate message to review before sending'
                : 'Voice dictation unsupported in this browser'
            }
            disabled={!speechSupported}
            onClick={handleToggleDictation}
            className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition disabled:opacity-50 ${
              dictating
                ? 'border-[var(--status-danger)] bg-[var(--status-danger)]/15 text-[var(--status-danger)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
            }`}
          >
            {dictating ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <input
            type="text"
            aria-label="Message AI Coach"
            value={draftInput}
            onChange={(e) => setDraftInput(e.target.value)}
            maxLength={2000}
            placeholder="Ask your AI Coach using your logged data..."
            className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          <ActionButton
            type="submit"
            loading={isSending}
          >
            <Send className="h-4 w-4" />
            Send
          </ActionButton>
        </form>
      </SpecularCard>

      {/* Adaptive Transformation Engine Evaluation Card (Module 2) */}
      <SpecularCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-base font-semibold">
                Central Transformation Engine
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Adaptive trend, adherence &amp; recovery evaluation · Human-approved
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {summary && (
              <StatusBadge
                tone={
                  summary.liveStatus === 'ON_TRACK'
                    ? 'success'
                    : summary.liveStatus === 'INSUFFICIENT_DATA'
                      ? 'neutral'
                      : 'warning'
                }
              >
                {summary.liveStatus.replace(/_/g, ' ')}
              </StatusBadge>
            )}
            <ActionButton
              type="button"
              variant="secondary"
              loading={mutations.evaluateTransformation.isPending}
              onClick={() =>
                mutations.evaluateTransformation.mutate({ windowDays: 14 })
              }
            >
              Evaluate Progress
            </ActionButton>
          </div>
        </div>

        {summaryQuery.isError && (
          <ErrorBanner
            message={summaryQuery.error.message}
            onRetry={() => summaryQuery.refetch()}
          />
        )}

        {mutations.evaluateTransformation.isError && (
          <ErrorBanner message={mutations.evaluateTransformation.error.message} />
        )}

        {summaryQuery.isLoading ? (
          <div className="skeleton-shimmer h-16 rounded-xl" />
        ) : summary ? (
          <div className="space-y-2">
            <p className="text-sm text-[var(--text-secondary)]">{summary.rationale}</p>
            <div className="flex flex-wrap gap-3 text-xs text-[var(--text-secondary)] tabular-nums">
              <span>Weigh-ins (14d): {summary.weighInCount14d}</span>
              <span>
                Observed Rate:{' '}
                {summary.observedRateKgPerWeek !== null
                  ? `${summary.observedRateKgPerWeek > 0 ? '+' : ''}${summary.observedRateKgPerWeek} kg/wk`
                  : '--'}
              </span>
              <span>Safety Floor: {summary.safetyFloorKcal} kcal</span>
            </div>

            {pendingAssessment && (
              <div className="space-y-2.5 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--bg-elevated)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                    Proposed Adjustment:{' '}
                    {pendingAssessment.recommendedCalorieDelta > 0 ? '+' : ''}
                    {pendingAssessment.recommendedCalorieDelta} kcal/day (
                    {Math.round(pendingAssessment.proposedTargetCalories)} kcal target)
                  </p>
                  {pendingAssessment.safetyFloorApplied && (
                    <StatusBadge tone="warning">Safety Floor Clamped</StatusBadge>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Macros: P {Math.round(pendingAssessment.proposedProteinG)}g · C{' '}
                  {Math.round(pendingAssessment.proposedCarbsG)}g · F{' '}
                  {Math.round(pendingAssessment.proposedFatG)}g
                </p>
                <div className="flex flex-wrap gap-2">
                  <ActionButton
                    type="button"
                    loading={mutations.applyAdjustment.isPending}
                    onClick={() =>
                      mutations.applyAdjustment.mutate(pendingAssessment.id)
                    }
                  >
                    <Check className="h-4 w-4" />
                    Confirm &amp; Apply Target
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant="ghost"
                    loading={mutations.dismissAssessment.isPending}
                    onClick={() =>
                      mutations.dismissAssessment.mutate(pendingAssessment.id)
                    }
                  >
                    <X className="h-4 w-4" />
                    Dismiss
                  </ActionButton>
                </div>
                {mutations.applyAdjustment.isError && (
                  <ErrorBanner message={mutations.applyAdjustment.error.message} />
                )}
                {mutations.dismissAssessment.isError && (
                  <ErrorBanner message={mutations.dismissAssessment.error.message} />
                )}
              </div>
            )}
          </div>
        ) : null}
      </SpecularCard>
    </div>
  );
}
