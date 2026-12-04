'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Mic, MicOff, Sparkles, X } from 'lucide-react';
import { ActionButton, ErrorBanner, StatusBadge } from '@/components/ui/primitives';
import { usePhase6Mutations } from '@/hooks/use-phase6';
import type { DetectedMealFood, MealType } from '@/lib/contracts/api';
import { CANONICAL_MEAL_SLOTS, formatMealTypeLabel, roundMacro } from '@/lib/nutrition-math';
import type { StagedMealFood } from '@/components/nutrition/MealBuilderForm';

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface ReviewVoiceRow extends DetectedMealFood {
  localId: string;
  selected: boolean;
}

export function VoiceMealDrawer({
  open,
  defaultMealType,
  onClose,
  onStageToComposer,
}: {
  open: boolean;
  defaultMealType: MealType;
  onClose: () => void;
  onStageToComposer: (mealType: MealType, items: StagedMealFood[]) => void;
}) {
  const { parseVoiceMeal } = usePhase6Mutations();
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const [transcript, setTranscript] = useState('');
  const [selectedMealType, setSelectedMealType] = useState<MealType | null>(null);
  const mealType = selectedMealType ?? defaultMealType;
  const [listening, setListening] = useState(false);
  const [speechSupported] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rows, setRows] = useState<ReviewVoiceRow[]>([]);
  const [assumptions, setAssumptions] = useState<string[]>([]);
  const [allergenWarnings, setAllergenWarnings] = useState<string[]>([]);

  useEffect(() => {
    if (!open) {
      recognitionRef.current?.stop();
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        recognitionRef.current?.stop();
        setListening(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      recognitionRef.current?.stop();
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  function toggleDictation() {
    setErrorMsg(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMsg('Browser speech recognition is unavailable; type or paste your meal below.');
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) {
          setTranscript((prev) => (prev ? `${prev} ${spoken}` : spoken));
        }
      };
      rec.onerror = (ev) => {
        setListening(false);
        setErrorMsg(
          ev.error === 'not-allowed'
            ? 'Microphone permission denied. Type your meal description below instead.'
            : 'Voice capture interrupted. Edit the transcript box below and tap Parse Meal.',
        );
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setErrorMsg('Unable to start microphone capture; please use the text box below.');
    }
  }

  async function handleParse() {
    const cleaned = transcript.trim();
    if (cleaned.length < 2) {
      setErrorMsg('Enter or dictate at least 2 characters describing your meal.');
      return;
    }
    setErrorMsg(null);
    try {
      const res = await parseVoiceMeal.mutateAsync({
        transcript: cleaned,
        mealTypeHint: mealType,
        locale: 'en-IN',
      });
      if (CANONICAL_MEAL_SLOTS.includes(res.mealType as MealType)) {
        setSelectedMealType(res.mealType as MealType);
      }
      setAssumptions(res.assumptions ?? []);
      setAllergenWarnings(res.allergenWarnings ?? []);
      setRows(
        res.foods.map((f, idx) => ({
          ...f,
          localId: `voice-${Date.now()}-${idx}`,
          selected: true,
        })),
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to parse meal transcript.',
      );
    }
  }

  function handleStageSelected() {
    const chosen = rows.filter((r) => r.selected);
    if (chosen.length === 0) return;
    const staged: StagedMealFood[] = chosen.map((r) => ({
      localId: r.localId,
      catalogItemId: r.catalogItemId ?? undefined,
      name: r.name,
      calories: roundMacro(r.calories),
      protein: roundMacro(r.protein),
      carbs: roundMacro(r.carbs),
      fat: roundMacro(r.fat),
      fiber: null,
      sugar: null,
      sodium: null,
      servingSize: Math.max(0.1, Number(r.estimatedQuantity) || 1),
      servingUnit: r.unit || 'serving',
    }));
    onStageToComposer(mealType, staged);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-meal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="voice-meal-title" className="text-base font-bold text-[var(--text-primary)]">
              Voice-to-Log Meal Parser
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Speak naturally or type your meal — review every item before saving
            </p>
          </div>
          <button
            type="button"
            aria-label="Close voice meal drawer"
            onClick={onClose}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="voice-meal-transcript"
              className="text-xs font-medium text-[var(--text-secondary)]"
            >
              Spoken or Typed Meal Description
            </label>
            <button
              type="button"
              onClick={toggleDictation}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition ${
                listening
                  ? 'border-[var(--status-danger)] bg-[var(--status-danger)]/15 text-[var(--status-danger)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
              }`}
            >
              {speechSupported ? (
                listening ? (
                  <>
                    <MicOff className="h-4 w-4" />
                    Stop Mic
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4 text-[var(--accent-primary)]" />
                    Start Voice Mic
                  </>
                )
              ) : (
                <>
                  <MicOff className="h-4 w-4 text-[var(--text-muted)]" />
                  Mic Unavailable (Type Below)
                </>
              )}
            </button>
          </div>

          <textarea
            id="voice-meal-transcript"
            rows={3}
            maxLength={500}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="e.g. 2 rotis and 1 bowl dal tadka for lunch"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setTranscript('2 rotis and 1 bowl dal tadka for lunch')}
              className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Try: &ldquo;2 rotis and 1 bowl dal tadka for lunch&rdquo;
            </button>

            <ActionButton
              type="button"
              onClick={handleParse}
              disabled={parseVoiceMeal.isPending}
            >
              {parseVoiceMeal.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Parsing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Parse Meal
                </>
              )}
            </ActionButton>
          </div>
        </div>

        {errorMsg && <ErrorBanner message={errorMsg} />}

        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="warning">Advisory Parse · Edit Before Saving</StatusBadge>
              <select
                aria-label="Voice meal slot"
                value={mealType}
                onChange={(e) => setSelectedMealType(e.target.value as MealType)}
                className="min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--text-primary)]"
              >
                {CANONICAL_MEAL_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {formatMealTypeLabel(slot)}
                  </option>
                ))}
              </select>
            </div>

            {allergenWarnings.length > 0 && (
              <ErrorBanner message={allergenWarnings.join(' · ')} />
            )}

            {assumptions.length > 0 && (
              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                {assumptions.join(' ')}
              </p>
            )}

            <div className="space-y-2">
              {rows.map((row) => (
                <div
                  key={row.localId}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                >
                  <label className="flex cursor-pointer items-start gap-2.5 flex-1">
                    <input
                      type="checkbox"
                      checked={row.selected}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.localId === row.localId
                              ? { ...r, selected: e.target.checked }
                              : r,
                          ),
                        )
                      }
                      className="mt-1 h-4 w-4"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {row.name}
                        </span>
                        <StatusBadge
                          tone={row.matchSource === 'CATALOG' ? 'success' : 'neutral'}
                        >
                          {row.matchSource === 'CATALOG' ? 'Catalog Match' : 'AI Estimate'}
                        </StatusBadge>
                      </div>
                      <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                        {row.estimatedQuantity} {row.unit}
                        {row.grams ? ` (~${row.grams}g)` : ''} · {row.calories} kcal · P{' '}
                        {row.protein}g · C {row.carbs}g · F {row.fat}g
                      </p>
                    </div>
                  </label>
                </div>
              ))}
            </div>

            <ActionButton
              type="button"
              onClick={handleStageSelected}
              className="w-full"
            >
              <Check className="h-4 w-4" />
              Add Selected to Meal Composer
            </ActionButton>
          </div>
        )}
      </div>
    </div>
  );
}
