'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Barcode, Camera, Check, Loader2, Plus, StopCircle, X } from 'lucide-react';
import { ActionButton, ErrorBanner, StatusBadge } from '@/components/ui/primitives';
import { usePhase6Mutations } from '@/hooks/use-phase6';
import { ApiError, apiClient } from '@/lib/api/client';
import type { BarcodeLookupResponse, FoodCuisine } from '@/lib/contracts/api';
import { roundMacro } from '@/lib/nutrition-math';
import type { StagedMealFood } from '@/components/nutrition/MealBuilderForm';

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

export function BarcodeScannerDrawer({
  open,
  onClose,
  onAddFoodToComposer,
}: {
  open: boolean;
  onClose: () => void;
  onAddFoodToComposer: (item: StagedMealFood) => void;
}) {
  const { lookupBarcode } = usePhase6Mutations();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  const [codeInput, setCodeInput] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraSupported] = useState(
    () =>
      typeof window !== 'undefined' &&
      'BarcodeDetector' in window &&
      Boolean(navigator.mediaDevices?.getUserMedia),
  );
  const [lookupResult, setLookupResult] = useState<BarcodeLookupResponse | null>(null);
  const [missingBarcode, setMissingBarcode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [servingsCount, setServingsCount] = useState(1);

  // Inline custom food fallback form state on 404
  const [customName, setCustomName] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [customKcal, setCustomKcal] = useState('250');
  const [customProtein, setCustomProtein] = useState('12');
  const [customCarbs, setCustomCarbs] = useState('30');
  const [customFat, setCustomFat] = useState('8');
  const [savingCustom, setSavingCustom] = useState(false);

  function stopMediaResources() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  function stopCamera() {
    stopMediaResources();
    setCameraActive(false);
  }

  function handleClose() {
    stopCamera();
    onClose();
  }

  useEffect(() => {
    if (!open) {
      stopMediaResources();
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopMediaResources();
        setCameraActive(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      stopMediaResources();
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  async function executeLookup(rawCode: string) {
    const cleaned = rawCode.trim();
    if (!/^\d{8,14}$/.test(cleaned)) {
      setErrorMsg('Enter an 8 to 14 digit numeric EAN/UPC barcode.');
      return;
    }
    setErrorMsg(null);
    setLookupResult(null);
    setMissingBarcode(null);
    setServingsCount(1);

    try {
      const res = await lookupBarcode.mutateAsync(cleaned);
      setLookupResult(res);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setMissingBarcode(cleaned);
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to look up barcode.',
        );
      }
    }
  }

  async function startCameraScan() {
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const Ctor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
        }
      ).BarcodeDetector;
      if (!Ctor) {
        stopCamera();
        return;
      }
      const detector = new Ctor({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
      });
      timerRef.current = window.setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const hits = await detector.detect(videoRef.current);
          const rawValue = hits[0]?.rawValue?.trim();
          if (rawValue && /^\d{8,14}$/.test(rawValue)) {
            setCodeInput(rawValue);
            stopCamera();
            void executeLookup(rawValue);
          }
        } catch {
          // Ignore intermittent frame detection errors
        }
      }, 450);
    } catch {
      stopCamera();
      setErrorMsg('Camera access unavailable; enter the barcode digits manually below.');
    }
  }

  function handleStageMatchedItem() {
    if (!lookupResult) return;
    const item = lookupResult.item;
    const preset =
      item.commonServings.find((s) => s.isDefault) ??
      item.commonServings[0] ?? { label: '100g', unit: 'g', grams: 100 };
    const totalGrams = Math.max(1, preset.grams * servingsCount);
    const ratio = totalGrams / 100;
    onAddFoodToComposer({
      localId: `barcode-${Date.now()}`,
      catalogItemId: item.id,
      name: item.brandName ? `${item.brandName} ${item.name}` : item.name,
      calories: Math.round(item.caloriesPer100g * ratio),
      protein: roundMacro(item.proteinPer100g * ratio),
      carbs: roundMacro(item.carbsPer100g * ratio),
      fat: roundMacro(item.fatPer100g * ratio),
      fiber: item.fiberPer100g !== null && item.fiberPer100g !== undefined ? roundMacro(item.fiberPer100g * ratio) : null,
      sugar: item.sugarPer100g !== null && item.sugarPer100g !== undefined ? roundMacro(item.sugarPer100g * ratio) : null,
      sodium: item.sodiumMgPer100g !== null && item.sodiumMgPer100g !== undefined ? roundMacro(item.sodiumMgPer100g * ratio) : null,
      servingSize: totalGrams,
      servingUnit: 'g',
    });
    onClose();
  }

  async function handleCreateCustomBarcodeFood(e: React.FormEvent) {
    e.preventDefault();
    if (!missingBarcode || !customName.trim()) return;
    setSavingCustom(true);
    setErrorMsg(null);
    try {
      const created = await apiClient.createCustomFood({
        name: customName.trim(),
        brandName: customBrand.trim() || undefined,
        barcode: missingBarcode,
        cuisine: 'GLOBAL' as FoodCuisine,
        category: 'PACKAGED',
        caloriesPer100g: Math.max(0, Number(customKcal) || 0),
        proteinPer100g: Math.max(0, Number(customProtein) || 0),
        carbsPer100g: Math.max(0, Number(customCarbs) || 0),
        fatPer100g: Math.max(0, Number(customFat) || 0),
        commonServings: [{ label: '100g', unit: 'g', grams: 100, isDefault: true }],
      });
      setLookupResult({
        matched: true,
        barcode: missingBarcode,
        item: created,
        profileWarnings: [],
        hasProfileConflict: false,
      });
      setMissingBarcode(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save custom barcode food.',
      );
    } finally {
      setSavingCustom(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-scanner-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="barcode-scanner-title" className="text-base font-bold text-[var(--text-primary)]">
              Barcode Food Lookup
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Scan packaged EAN/UPC barcodes or type digits directly
            </p>
          </div>
          <button
            type="button"
            aria-label="Close barcode scanner"
            onClick={handleClose}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {cameraSupported && (
          <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Camera Barcode Scanner
              </span>
              {cameraActive ? (
                <ActionButton type="button" variant="secondary" onClick={stopCamera}>
                  <StopCircle className="h-4 w-4" />
                  Stop Camera
                </ActionButton>
              ) : (
                <ActionButton type="button" variant="secondary" onClick={startCameraScan}>
                  <Camera className="h-4 w-4" />
                  Start Camera Scan
                </ActionButton>
              )}
            </div>
            {cameraActive && (
              <video
                ref={videoRef}
                playsInline
                muted
                className="max-h-48 w-full rounded-lg bg-black object-cover"
              />
            )}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executeLookup(codeInput);
          }}
          className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
        >
          <label
            htmlFor="barcode-numeric-input"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Barcode Number (EAN-8 / UPC-A / EAN-13)
          </label>
          <div className="flex gap-2">
            <input
              id="barcode-numeric-input"
              type="text"
              inputMode="numeric"
              pattern="\d{8,14}"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.replace(/[^\d]/g, '').slice(0, 14))}
              placeholder="e.g. 8901491100205"
              className="tabular-nums min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
            />
            <ActionButton type="submit" disabled={lookupBarcode.isPending}>
              {lookupBarcode.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Barcode className="h-4 w-4" />
              )}
              Lookup
            </ActionButton>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[
              { code: '8901491100205', label: 'Oats (8901491100205)' },
              { code: '8906067020014', label: 'Whey (8906067020014)' },
            ].map((sample) => (
              <button
                key={sample.code}
                type="button"
                onClick={() => {
                  setCodeInput(sample.code);
                  void executeLookup(sample.code);
                }}
                className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </form>

        {errorMsg && <ErrorBanner message={errorMsg} />}

        {lookupResult && (
          <div className="space-y-3 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--bg-elevated)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {lookupResult.item.brandName ? `${lookupResult.item.brandName} · ` : ''}
                  {lookupResult.item.name}
                </p>
                <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                  Per 100g: {lookupResult.item.caloriesPer100g} kcal · P{' '}
                  {lookupResult.item.proteinPer100g}g · C {lookupResult.item.carbsPer100g}g · F{' '}
                  {lookupResult.item.fatPer100g}g
                </p>
              </div>
              <StatusBadge tone="success">Matched #{lookupResult.barcode}</StatusBadge>
            </div>

            {lookupResult.profileWarnings.length > 0 && (
              <ErrorBanner message={lookupResult.profileWarnings.join(' ')} />
            )}

            <div className="flex items-center gap-3">
              <label
                htmlFor="barcode-servings-multiplier"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Servings (x {lookupResult.item.commonServings[0]?.label ?? '100g'})
              </label>
              <input
                id="barcode-servings-multiplier"
                type="number"
                min={0.25}
                max={20}
                step={0.25}
                value={servingsCount}
                onChange={(e) => setServingsCount(Math.max(0.25, Number(e.target.value) || 1))}
                className="tabular-nums min-h-[44px] w-24 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
              />
            </div>

            <ActionButton type="button" onClick={handleStageMatchedItem} className="w-full">
              <Check className="h-4 w-4" />
              Add to Meal Composer
            </ActionButton>
          </div>
        )}

        {missingBarcode && (
          <form
            onSubmit={handleCreateCustomBarcodeFood}
            className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                No match for barcode #{missingBarcode}
              </p>
              <StatusBadge tone="neutral">Create Custom Food</StatusBadge>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <label className="text-[11px] text-[var(--text-secondary)]">
                Food Name
                <input
                  type="text"
                  required
                  placeholder="Food Name"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[11px] text-[var(--text-secondary)]">
                Brand (optional)
                <input
                  type="text"
                  placeholder="Brand (optional)"
                  value={customBrand}
                  onChange={(e) => setCustomBrand(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <label className="text-[11px] text-[var(--text-secondary)]">
                Kcal / 100g
                <input
                  type="number"
                  min={0}
                  max={1000}
                  required
                  value={customKcal}
                  onChange={(e) => setCustomKcal(e.target.value)}
                  className="tabular-nums mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[11px] text-[var(--text-secondary)]">
                Protein / 100g
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={customProtein}
                  onChange={(e) => setCustomProtein(e.target.value)}
                  className="tabular-nums mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[11px] text-[var(--text-secondary)]">
                Carbs / 100g
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={customCarbs}
                  onChange={(e) => setCustomCarbs(e.target.value)}
                  className="tabular-nums mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[11px] text-[var(--text-secondary)]">
                Fat / 100g
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={customFat}
                  onChange={(e) => setCustomFat(e.target.value)}
                  className="tabular-nums mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                />
              </label>
            </div>

            <ActionButton type="submit" disabled={savingCustom} className="w-full">
              <Plus className="h-4 w-4" />
              {savingCustom ? 'Saving...' : 'Save Custom Food with Barcode'}
            </ActionButton>
          </form>
        )}
      </div>
    </div>
  );
}
