'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { Camera, Check, Loader2, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { ActionButton, ErrorBanner, StatusBadge } from '@/components/ui/primitives';
import { usePhase6Mutations } from '@/hooks/use-phase6';
import { useLogMealMutation } from '@/hooks/use-nutrition';
import {
  needsMealPhotoPreparation,
  prepareMealPhotoUpload,
  validateMealPhotoFile,
} from '@/lib/image-compression';
import type { MealType } from '@/lib/contracts/api';
import { CANONICAL_MEAL_SLOTS, formatMealTypeLabel, roundMacro } from '@/lib/nutrition-math';
import type { StagedMealFood } from '@/components/nutrition/MealBuilderForm';

interface EditableDetectedItem {
  localId: string;
  name: string;
  estimatedQuantity: number;
  unit: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  confidence: number;
  catalogItemId?: string | null;
}

export function MealPhotoScanDrawer({
  open,
  selectedDate,
  defaultMealType,
  onClose,
  onStageToComposer,
  onLoggedSuccess,
}: {
  open: boolean;
  selectedDate: string;
  defaultMealType: MealType;
  onClose: () => void;
  onStageToComposer: (mealType: MealType, items: StagedMealFood[]) => void;
  onLoggedSuccess?: () => void;
}) {
  const { analyzeMealPhoto } = usePhase6Mutations();
  const logMealMutation = useLogMealMutation(selectedDate);

  const [file, setFile] = useState<File | null>(null);
  const [mealHint, setMealHint] = useState('');
  const [isPreparingPhoto, setIsPreparingPhoto] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [selectedMealType, setSelectedMealType] = useState<MealType | null>(null);
  const mealType = selectedMealType ?? defaultMealType;
  const [items, setItems] = useState<
    Array<EditableDetectedItem & { catalogMatched?: boolean }>
  >([]);
  const [assumptions, setAssumptions] = useState<string[]>([]);
  const [allergenWarnings, setAllergenWarnings] = useState<string[]>([]);
  const [verificationWarnings, setVerificationWarnings] = useState<string[]>([]);
  const [atwaterVerified, setAtwaterVerified] = useState<boolean | null>(null);
  const [isMockFallback, setIsMockFallback] = useState(false);
  const [overallConfidence, setOverallConfidence] = useState<number | null>(null);
  const [exifStripped, setExifStripped] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setClientError(null);
    const chosen = e.target.files?.[0] ?? null;
    if (!chosen) return;
    const validationError = validateMealPhotoFile(chosen);
    if (validationError) {
      setClientError(validationError);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(chosen);
    setPreviewUrl(URL.createObjectURL(chosen));
    setItems([]);
    setOverallConfidence(null);
  }

  async function handleAnalyze() {
    if (!file) {
      setClientError('Choose or capture a meal photograph first.');
      return;
    }
    setClientError(null);
    try {
      let preparedFile = file;
      if (needsMealPhotoPreparation(file)) {
        setIsPreparingPhoto(true);
        preparedFile = await prepareMealPhotoUpload(file);
        setIsPreparingPhoto(false);
      }
      const res = await analyzeMealPhoto.mutateAsync(
        mealHint.trim()
          ? { file: preparedFile, mealHint: mealHint.trim() }
          : preparedFile,
      );
      const slot = CANONICAL_MEAL_SLOTS.includes(res.mealType as MealType)
        ? (res.mealType as MealType)
        : mealType;
      setSelectedMealType(slot);
      setOverallConfidence(res.confidence);
      setAssumptions(res.assumptions ?? []);
      setAllergenWarnings(res.allergenWarnings ?? []);
      setVerificationWarnings(res.verificationWarnings ?? []);
      setAtwaterVerified(
        typeof res.atwaterVerified === 'boolean' ? res.atwaterVerified : null,
      );
      setIsMockFallback(Boolean(res.isMockFallback));
      setExifStripped(Boolean(res.exifStripped));
      setItems(
        res.foods.map((f, idx) => ({
          localId: `photo-${Date.now()}-${idx}`,
          name: f.name,
          estimatedQuantity: f.estimatedQuantity,
          unit: f.unit,
          calories: f.calories,
          protein: f.protein,
          carbs: f.carbs,
          fat: f.fat,
          confidence: f.confidence,
          catalogItemId: f.catalogItemId ?? null,
          catalogMatched: Boolean(f.catalogMatched || f.catalogItemId),
        })),
      );
    } catch (err) {
      setIsPreparingPhoto(false);
      setClientError(
        err instanceof Error ? err.message : 'Unable to analyze meal photograph.',
      );
    }
  }

  function updateItem(
    localId: string,
    patch: Partial<EditableDetectedItem>,
  ) {
    setItems((prev) =>
      prev.map((row) => (row.localId === localId ? { ...row, ...patch } : row)),
    );
  }

  function removeItem(localId: string) {
    setItems((prev) => prev.filter((row) => row.localId !== localId));
  }

  function buildStagedFoods(): StagedMealFood[] {
    return items.map((item) => ({
      localId: item.localId,
      catalogItemId: item.catalogItemId ?? undefined,
      name: item.name.trim() || 'Scanned Meal Item',
      calories: Math.max(0, roundMacro(item.calories)),
      protein: Math.max(0, roundMacro(item.protein)),
      carbs: Math.max(0, roundMacro(item.carbs)),
      fat: Math.max(0, roundMacro(item.fat)),
      fiber: null,
      sugar: null,
      sodium: null,
      servingSize: Math.max(0.1, Number(item.estimatedQuantity) || 1),
      servingUnit: item.unit.trim() || 'serving',
    }));
  }

  async function handleConfirmAndLogNow() {
    if (items.length === 0) return;
    setClientError(null);
    try {
      const foods = buildStagedFoods().map((item) => ({
        catalogItemId: item.catalogItemId,
        name: item.name,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
        fiber: item.fiber,
        sugar: item.sugar,
        sodium: item.sodium,
        servingSize: item.servingSize,
        servingUnit: item.servingUnit,
      }));
      const isoTimestamp = `${selectedDate}T12:00:00.000Z`;
      await logMealMutation.mutateAsync({
        mealType,
        timestamp: isoTimestamp,
        foods,
      });
      onLoggedSuccess?.();
      onClose();
    } catch (err) {
      setClientError(
        err instanceof Error ? err.message : 'Unable to save confirmed meal.',
      );
    }
  }

  const totalKcal = Math.round(items.reduce((acc, i) => acc + (Number(i.calories) || 0), 0));
  const totalProtein = roundMacro(items.reduce((acc, i) => acc + (Number(i.protein) || 0), 0));
  const totalCarbs = roundMacro(items.reduce((acc, i) => acc + (Number(i.carbs) || 0), 0));
  const totalFat = roundMacro(items.reduce((acc, i) => acc + (Number(i.fat) || 0), 0));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-scan-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-x-hidden overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="photo-scan-title" className="text-base font-bold text-[var(--text-primary)]">
              Meal Photo Scan
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              EXIF/GPS stripped in memory · Always review &amp; edit before logging
            </p>
          </div>
          <button
            type="button"
            aria-label="Close photo scan modal"
            onClick={onClose}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
          <label
            htmlFor="meal-photo-input"
            className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
          >
            <Camera className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>
              {file ? file.name : 'Choose or capture meal photo (JPEG, PNG, WebP · auto-optimized)'}
            </span>
            <input
              id="meal-photo-input"
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              capture="environment"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          {previewUrl && (
            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-black/20">
              <Image
                unoptimized
                src={previewUrl}
                alt="Selected meal preview"
                width={480}
                height={192}
                className="max-h-48 w-full object-contain"
              />
            </div>
          )}

          <div className="space-y-1">
            <label
              htmlFor="meal-photo-hint-input"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Optional Dish Context Hint (helps identify regional dishes &amp; portion size)
            </label>
            <input
              id="meal-photo-hint-input"
              type="text"
              maxLength={120}
              value={mealHint}
              onChange={(e) => setMealHint(e.target.value)}
              placeholder="e.g. 2 paneer chapatis with dal tadka"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <ActionButton
            type="button"
            onClick={handleAnalyze}
            disabled={!file || isPreparingPhoto || analyzeMealPhoto.isPending}
            className="w-full"
          >
            {isPreparingPhoto || analyzeMealPhoto.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing photo...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Analyze Meal Photo
              </>
            )}
          </ActionButton>
        </div>

        {clientError && <ErrorBanner message={clientError} />}

        {items.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="warning">AI Estimate · Not Saved Yet</StatusBadge>
              {overallConfidence !== null && (
                <StatusBadge tone="info">
                  Confidence {Math.round(overallConfidence * 100)}%
                </StatusBadge>
              )}
              {exifStripped && (
                <StatusBadge tone="success">
                  <ShieldCheck className="mr-1 h-3 w-3 inline" />
                  EXIF/GPS Stripped
                </StatusBadge>
              )}
              {atwaterVerified !== null && (
                <StatusBadge tone={atwaterVerified ? 'success' : 'warning'}>
                  {atwaterVerified ? 'Atwater Macro-Checked' : 'Check Macro/Kcal Balance'}
                </StatusBadge>
              )}
            </div>

            {isMockFallback && (
              <div className="rounded-xl border border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 px-3 py-2 text-xs text-[var(--text-primary)]">
                Simulated Demo Vision Fallback: Live Gemini Vision API key is not configured — review or edit items manually.
              </div>
            )}

            {verificationWarnings.length > 0 && (
              <div className="rounded-xl border border-[var(--status-warning)]/35 bg-[var(--status-warning)]/10 px-3 py-2 text-xs text-[var(--text-secondary)] space-y-1">
                {verificationWarnings.map((w, i) => (
                  <p key={`${w}-${i}`}>• {w}</p>
                ))}
              </div>
            )}

            {allergenWarnings.length > 0 && (
              <ErrorBanner message={allergenWarnings.join(' · ')} />
            )}

            {assumptions.length > 0 && (
              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                {assumptions.join(' ')}
              </p>
            )}

            <div className="space-y-1">
              <label
                htmlFor="photo-scan-meal-slot"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Target Meal Slot
              </label>
              <select
                id="photo-scan-meal-slot"
                value={mealType}
                onChange={(e) => setSelectedMealType(e.target.value as MealType)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
              >
                {CANONICAL_MEAL_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {formatMealTypeLabel(slot)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2.5">
              {items.map((item) => (
                <div
                  key={item.localId}
                  className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      aria-label="Food name"
                      value={item.name}
                      onChange={(e) => updateItem(item.localId, { name: e.target.value })}
                      className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-sm font-medium text-[var(--text-primary)]"
                    />
                    {item.catalogMatched && (
                      <StatusBadge tone="success">Catalog Matched</StatusBadge>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeItem(item.localId)}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--status-danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                    <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                      Qty
                      <input
                        type="number"
                        step="0.5"
                        min={0.1}
                        value={item.estimatedQuantity}
                        onChange={(e) =>
                          updateItem(item.localId, {
                            estimatedQuantity: Math.max(0.1, Number(e.target.value) || 0.1),
                          })
                        }
                        className="tabular-nums min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                      Unit
                      <input
                        type="text"
                        value={item.unit}
                        onChange={(e) => updateItem(item.localId, { unit: e.target.value })}
                        className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                      Kcal
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        value={item.calories}
                        onChange={(e) =>
                          updateItem(item.localId, { calories: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="tabular-nums min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                      Protein (g)
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={500}
                        value={item.protein}
                        onChange={(e) =>
                          updateItem(item.localId, { protein: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="tabular-nums min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                      Carbs (g)
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={1000}
                        value={item.carbs}
                        onChange={(e) =>
                          updateItem(item.localId, { carbs: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="tabular-nums min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                      Fat (g)
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={500}
                        value={item.fat}
                        onChange={(e) =>
                          updateItem(item.localId, { fat: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="tabular-nums min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">Edited Total</span>
              <span className="tabular-nums font-bold text-[var(--text-primary)]">
                {totalKcal} kcal · P {totalProtein}g · C {totalCarbs}g · F {totalFat}g
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => {
                  onStageToComposer(mealType, buildStagedFoods());
                  onClose();
                }}
                className="flex-1"
              >
                Stage in Meal Composer
              </ActionButton>
              <ActionButton
                type="button"
                onClick={handleConfirmAndLogNow}
                disabled={logMealMutation.isPending}
                className="flex-1"
              >
                <Check className="h-4 w-4" />
                {logMealMutation.isPending ? 'Saving...' : 'Confirm & Log Meal'}
              </ActionButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
