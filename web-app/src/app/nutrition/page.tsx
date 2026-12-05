'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Barcode,
  Camera,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Mic,
  Plus,
  Search,
  Utensils,
} from 'lucide-react';
import type {
  FoodResponse,
  FoodSubstitute,
  MealType,
} from '@/lib/contracts/api';
import {
  useDailyNutrition,
  useDeleteMealMutation,
  useLogWaterMutation,
} from '@/hooks/use-nutrition';
import { useSession } from '@/hooks/use-session';
import {
  CANONICAL_MEAL_SLOTS,
  formatMealTypeLabel,
  roundMacro,
  shiftLocalDateYYYYMMDD,
} from '@/lib/nutrition-math';
import { formatLocalDateYYYYMMDD, cn } from '@/lib/utils';
import { useAppStore } from '@/stores/app-store';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  HonestEmptyState,
  MetricProgressBar,
  SpecularCard,
} from '@/components/ui/primitives';
import { MacroRingSummary } from '@/components/nutrition/MacroRingSummary';
import {
  MealBuilderForm,
  type StagedMealFood,
} from '@/components/nutrition/MealBuilderForm';
import { MealTimeline } from '@/components/nutrition/MealTimeline';
import { CustomRecipeManager } from '@/components/nutrition/CustomRecipeManager';
import { NutritionAnalyticsPanel } from '@/components/nutrition/NutritionAnalyticsPanel';
import { NutritionGoalModal } from '@/components/nutrition/NutritionGoalModal';
import { SubstitutePanel } from '@/components/nutrition/SubstitutePanel';
import { MealPlannerPanel } from '@/components/nutrition/MealPlannerPanel';
import { MealPhotoScanDrawer } from '@/components/nutrition/MealPhotoScanDrawer';
import { VoiceMealDrawer } from '@/components/nutrition/VoiceMealDrawer';
import { BarcodeScannerDrawer } from '@/components/nutrition/BarcodeScannerDrawer';

type NutritionHubTab = 'today' | 'planner' | 'recipes' | 'analytics';

const HUB_TABS: Array<{ id: NutritionHubTab; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'planner', label: 'Meal Plan' },
  { id: 'recipes', label: 'Recipes' },
  { id: 'analytics', label: 'Analytics' },
];

export default function NutritionPage() {
  const { authenticated, isLoading: sessionLoading } = useSession();
  const selectedDate = useAppStore((s) => s.selectedDate);
  const setSelectedDate = useAppStore((s) => s.setSelectedDate);

  const [activeTab, setActiveTab] = useState<NutritionHubTab>('today');
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [searchFoodOpen, setSearchFoodOpen] = useState(false);
  const [photoScanOpen, setPhotoScanOpen] = useState(false);
  const [voiceLogOpen, setVoiceLogOpen] = useState(false);
  const [barcodeScanOpen, setBarcodeScanOpen] = useState(false);

  const [composerMealType, setComposerMealType] = useState<MealType>('LUNCH');
  const [stagedFoods, setStagedFoods] = useState<StagedMealFood[]>([]);
  const [swapNotice, setSwapNotice] = useState<string | null>(null);
  const [timelineSwapTarget, setTimelineSwapTarget] = useState<{
    foodItemId: string;
    foodName: string;
    mealType: MealType;
  } | null>(null);

  const dailyQuery = useDailyNutrition(selectedDate, authenticated);
  const waterMutation = useLogWaterMutation(selectedDate);
  const deleteMealMutation = useDeleteMealMutation(selectedDate);

  if (sessionLoading) {
    return (
      <div className="space-y-4">
        <CardSkeleton lines={2} />
        <CardSkeleton lines={4} />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <HonestEmptyState
        icon={<Utensils className="h-5 w-5" />}
        title="Sign in to view and log Nutrition"
        description="Your daily calories, macros, Indian & global food logs, custom recipes, and hydration sync directly once signed in."
        action={
          <Link href="/login">
            <ActionButton>Sign In</ActionButton>
          </Link>
        }
      />
    );
  }

  const data = dailyQuery.data;
  const totalWaterMl = data?.waterLogs.reduce((acc, w) => acc + w.amount, 0) ?? 0;
  const waterGoalMl = data?.goals.water ?? 2500;
  const todayStr = formatLocalDateYYYYMMDD();

  function handleTimelineSwapTrigger(food: FoodResponse, mealType: MealType) {
    if (!food.catalogItemId) return;
    setTimelineSwapTarget({
      foodItemId: food.catalogItemId,
      foodName: food.name,
      mealType,
    });
  }

  function handleUseTimelineSwap(swap: FoodSubstitute) {
    if (!timelineSwapTarget) return;
    const slot: MealType = CANONICAL_MEAL_SLOTS.includes(
      timelineSwapTarget.mealType,
    )
      ? timelineSwapTarget.mealType
      : 'LUNCH';
    const localId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `swap-${Date.now()}`;

    const nextFood: StagedMealFood = {
      localId,
      catalogItemId: swap.foodItem.id,
      name: swap.foodItem.name,
      servingSize: swap.recommendedGrams,
      servingUnit: 'g',
      totalGrams: swap.recommendedGrams,
      calories: Math.round(swap.calories),
      protein: roundMacro(swap.protein, 1),
      carbs: roundMacro(swap.carbs, 1),
      fat: roundMacro(swap.fat, 1),
      fiber: swap.fiber ?? null,
      sugar: null,
      sodium: null,
    };

    setComposerMealType(slot);
    setStagedFoods((prev) => [...prev, nextFood]);
    setSwapNotice(
      `Added ${swap.foodItem.name} (${swap.recommendedGrams}g) to ${formatMealTypeLabel(slot)} composer.`,
    );
    setTimelineSwapTarget(null);
  }

  return (
    <div className="min-w-0 space-y-5">
      {/* Header + Local Date Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Nutrition</h1>
          <p className="tabular-nums text-xs text-[var(--text-secondary)]">
            {selectedDate === todayStr ? `Today · ${selectedDate}` : selectedDate}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => setSelectedDate(shiftLocalDateYYYYMMDD(selectedDate, -1))}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <input
            type="date"
            aria-label="Select nutrition date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) {
                setSelectedDate(e.target.value);
              }
            }}
            className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
          />

          <button
            type="button"
            aria-label="Next day"
            onClick={() => setSelectedDate(shiftLocalDateYYYYMMDD(selectedDate, 1))}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4-Tab Mobile Hub */}
      <div
        role="tablist"
        aria-label="Nutrition sections"
        className="grid grid-cols-4 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5"
      >
        {HUB_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'min-h-[44px] rounded-xl px-3 text-xs font-semibold transition-colors sm:text-sm',
                active
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'today' && (
        <div className="space-y-5">
          {dailyQuery.isError && (
            <ErrorBanner
              message={dailyQuery.error.message}
              onRetry={() => dailyQuery.refetch()}
            />
          )}

          {dailyQuery.isLoading ? (
            <CardSkeleton lines={4} />
          ) : (
            data && (
              <>
                <SpecularCard className="space-y-2.5 p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        Quick Food Log
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Instant food search, AI photo scan, voice, or barcode
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <ActionButton
                      type="button"
                      onClick={() => setSearchFoodOpen(true)}
                      className="w-full"
                    >
                      <Search className="h-4 w-4 shrink-0" />
                      <span>Search Food</span>
                    </ActionButton>
                    <ActionButton
                      type="button"
                      variant="secondary"
                      onClick={() => setPhotoScanOpen(true)}
                      className="w-full"
                    >
                      <Camera className="h-4 w-4 shrink-0" />
                      <span>Photo Scan</span>
                    </ActionButton>
                    <ActionButton
                      type="button"
                      variant="secondary"
                      onClick={() => setVoiceLogOpen(true)}
                      className="w-full"
                    >
                      <Mic className="h-4 w-4 shrink-0" />
                      <span>Voice Log</span>
                    </ActionButton>
                    <ActionButton
                      type="button"
                      variant="secondary"
                      onClick={() => setBarcodeScanOpen(true)}
                      className="w-full"
                    >
                      <Barcode className="h-4 w-4 shrink-0" />
                      <span>Barcode</span>
                    </ActionButton>
                  </div>
                </SpecularCard>

                <MacroRingSummary
                  summary={data.summary}
                  goals={data.goals}
                  remaining={data.remaining}
                  onEditGoals={() => setGoalModalOpen(true)}
                />

                <SpecularCard className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Droplets
                        className="h-5 w-5 text-[var(--status-info)]"
                        aria-hidden="true"
                      />
                      <div>
                        <h2 className="text-base font-semibold">Hydration</h2>
                        <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                          {(totalWaterMl / 1000).toFixed(2)}L /{' '}
                          {(waterGoalMl / 1000).toFixed(2)}L ({totalWaterMl} ml)
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <ActionButton
                        type="button"
                        variant="secondary"
                        disabled={waterMutation.isPending}
                        onClick={() => waterMutation.mutate(250)}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        +250 ml
                      </ActionButton>
                      <ActionButton
                        type="button"
                        variant="secondary"
                        disabled={waterMutation.isPending}
                        onClick={() => waterMutation.mutate(500)}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        +500 ml
                      </ActionButton>
                    </div>
                  </div>
                  <MetricProgressBar
                    label="Water Intake"
                    value={totalWaterMl}
                    max={waterGoalMl}
                    unit="ml"
                    colorClass="bg-[var(--status-info)]"
                  />
                  {waterMutation.isError && (
                    <p role="alert" className="text-xs text-[var(--status-danger)]">
                      {waterMutation.error.message}
                    </p>
                  )}
                </SpecularCard>

                <MealBuilderForm
                  selectedDate={selectedDate}
                  mealType={composerMealType}
                  onMealTypeChange={setComposerMealType}
                  stagedFoods={stagedFoods}
                  onStagedFoodsChange={setStagedFoods}
                  searchOpen={searchFoodOpen}
                  onSearchOpenChange={setSearchFoodOpen}
                  swapNotice={swapNotice}
                  onClearSwapNotice={() => setSwapNotice(null)}
                />

                <MealTimeline
                  selectedDate={selectedDate}
                  meals={data.meals}
                  summary={data.summary}
                  deletingMealId={
                    deleteMealMutation.isPending
                      ? (deleteMealMutation.variables ?? null)
                      : null
                  }
                  onDeleteMeal={(mealId) => deleteMealMutation.mutate(mealId)}
                  onSwapFood={handleTimelineSwapTrigger}
                />

                <NutritionGoalModal
                  open={goalModalOpen}
                  onClose={() => setGoalModalOpen(false)}
                  goals={data.goals}
                  selectedDate={selectedDate}
                />
              </>
            )
          )}
        </div>
      )}

      {activeTab === 'planner' && (
        <MealPlannerPanel enabled={activeTab === 'planner'} />
      )}

      {activeTab === 'recipes' && (
        <CustomRecipeManager
          selectedDate={selectedDate}
          enabled={activeTab === 'recipes'}
        />
      )}

      {activeTab === 'analytics' && (
        <NutritionAnalyticsPanel enabled={activeTab === 'analytics'} />
      )}

      <SubstitutePanel
        open={Boolean(timelineSwapTarget)}
        foodItemId={timelineSwapTarget?.foodItemId ?? null}
        foodName={timelineSwapTarget?.foodName ?? ''}
        onClose={() => setTimelineSwapTarget(null)}
        onUseSwap={handleUseTimelineSwap}
      />

      <MealPhotoScanDrawer
        open={photoScanOpen}
        selectedDate={selectedDate}
        defaultMealType={composerMealType}
        onClose={() => setPhotoScanOpen(false)}
        onStageToComposer={(slot, items) => {
          setComposerMealType(slot);
          setStagedFoods((prev) => [...prev, ...items]);
          setSwapNotice(`Staged ${items.length} photo-scanned item(s) into Meal Composer.`);
        }}
        onLoggedSuccess={() => {
          setSwapNotice('Confirmed photo meal logged to your daily diary.');
        }}
      />

      <VoiceMealDrawer
        open={voiceLogOpen}
        defaultMealType={composerMealType}
        onClose={() => setVoiceLogOpen(false)}
        onStageToComposer={(slot, items) => {
          setComposerMealType(slot);
          setStagedFoods((prev) => [...prev, ...items]);
          setSwapNotice(`Staged ${items.length} voice-parsed item(s) into Meal Composer.`);
        }}
      />

      <BarcodeScannerDrawer
        open={barcodeScanOpen}
        onClose={() => setBarcodeScanOpen(false)}
        onAddFoodToComposer={(item) => {
          setStagedFoods((prev) => [...prev, item]);
          setSwapNotice(`Added ${item.name} from barcode lookup into Meal Composer.`);
        }}
      />
    </div>
  );
}
