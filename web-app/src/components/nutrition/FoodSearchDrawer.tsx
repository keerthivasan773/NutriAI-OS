'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Minus,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  CreateCustomFoodPayloadSchema,
  DIETARY_TAG_OPTIONS,
  FOOD_CUISINE_OPTIONS,
  type FoodCatalogItem,
  type FoodCuisine,
} from '@/lib/contracts/api';
import {
  useCreateCustomFoodMutation,
  useDeleteCustomFoodMutation,
  useFoodSearch,
  useToggleFavoriteFoodMutation,
} from '@/hooks/use-nutrition';
import {
  formatCuisineLabel,
  formatDietaryTagLabel,
  formatNullableNutrient,
  scaleCatalogFoodMacros,
} from '@/lib/nutrition-math';
import { cn } from '@/lib/utils';
import { ModalViewportShell } from '@/components/ui/modal-shell';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  HonestEmptyState,
  StatusBadge,
} from '@/components/ui/primitives';

export type FoodSearchTab = 'all' | 'indian' | 'favorites' | 'recent' | 'custom';

export interface SelectedFoodDraft {
  catalogItem: FoodCatalogItem;
  servingLabel: string;
  servingUnit: string;
  servingGrams: number;
  quantity: number;
  totalGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
}

export interface FoodSearchDrawerProps {
  open: boolean;
  onClose: () => void;
  onSelectFood: (draft: SelectedFoodDraft) => void;
  onRequestSwap?: (food: FoodCatalogItem, targetGrams: number) => void;
  initialTab?: FoodSearchTab;
  actionLabel?: string;
  title?: string;
}

const SEARCH_TABS: Array<{ id: FoodSearchTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'indian', label: 'Indian' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'recent', label: 'Recent' },
  { id: 'custom', label: 'Custom' },
];

const QUICK_QUANTITIES = [0.5, 1, 1.5, 2] as const;

export function FoodSearchDrawer({
  open,
  onClose,
  onSelectFood,
  onRequestSwap,
  initialTab = 'all',
  actionLabel = 'Add to Meal',
  title = 'Food Catalog Search',
}: FoodSearchDrawerProps) {
  const [activeTab, setActiveTab] = useState<FoodSearchTab>(initialTab);
  const [indianFilter, setIndianFilter] = useState<'ALL_INDIAN' | FoodCuisine>('ALL_INDIAN');
  const [dietaryTag, setDietaryTag] = useState<string>('');
  const [respectProfile, setRespectProfile] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [pageOffset, setPageOffset] = useState(0);

  const [selectedFood, setSelectedFood] = useState<FoodCatalogItem | null>(null);
  const [servingIndex, setServingIndex] = useState(0);
  const [customGrams, setCustomGrams] = useState('100');
  const [quantity, setQuantity] = useState(1);

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customRegionalName, setCustomRegionalName] = useState('');
  const [customCuisine, setCustomCuisine] = useState<FoodCuisine>('PAN_INDIAN');
  const [customCategory, setCustomCategory] = useState('Homemade');
  const [customServingLabel, setCustomServingLabel] = useState('1 katori');
  const [customServingUnit, setCustomServingUnit] = useState('katori');
  const [customServingGrams, setCustomServingGrams] = useState('150');
  const [customCalories, setCustomCalories] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customFiber, setCustomFiber] = useState('');
  const [customFormError, setCustomFormError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim().slice(0, 80));
      setPageOffset(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const queryParams = useMemo(() => {
    const cuisine: FoodCuisine | undefined =
      activeTab === 'indian' && indianFilter !== 'ALL_INDIAN'
        ? indianFilter
        : undefined;

    return {
      q: debouncedQuery || undefined,
      cuisine,
      dietaryTag: dietaryTag || undefined,
      favoritesOnly: activeTab === 'favorites' ? true : undefined,
      recentOnly: activeTab === 'recent' ? true : undefined,
      customOnly: activeTab === 'custom' ? true : undefined,
      respectProfile: respectProfile || undefined,
      limit: 50,
      offset: pageOffset,
    };
  }, [activeTab, indianFilter, debouncedQuery, dietaryTag, respectProfile, pageOffset]);

  const searchQuery = useFoodSearch(queryParams, open);
  const toggleFavoriteMutation = useToggleFavoriteFoodMutation();
  const createCustomFoodMutation = useCreateCustomFoodMutation();
  const deleteCustomFoodMutation = useDeleteCustomFoodMutation();

  const items = useMemo(() => {
    const rawItems = searchQuery.data?.items ?? [];
    if (activeTab === 'indian' && indianFilter === 'ALL_INDIAN') {
      return rawItems.filter((item) => item.cuisine !== 'GLOBAL');
    }
    if (activeTab === 'custom') {
      return rawItems.filter((item) => item.createdByUserId !== null);
    }
    return rawItems;
  }, [searchQuery.data?.items, activeTab, indianFilter]);

  const servingPresets = useMemo(() => {
    if (!selectedFood) return [];
    const base =
      selectedFood.commonServings.length > 0
        ? selectedFood.commonServings
        : [{ label: '100g', unit: 'g', grams: 100, isDefault: true }];
    return [...base, { label: 'Custom grams', unit: 'g', grams: 0, isDefault: false }];
  }, [selectedFood]);

  const activePreset = servingPresets[servingIndex] ?? servingPresets[0] ?? null;
  const activeServingGrams =
    activePreset && activePreset.grams > 0
      ? activePreset.grams
      : Math.max(1, Number(customGrams) || 100);
  const activeServingUnit =
    activePreset && activePreset.grams > 0 ? activePreset.unit : 'g';
  const activeServingLabel =
    activePreset && activePreset.grams > 0
      ? activePreset.label
      : `${activeServingGrams}g`;

  const scaledPreview = selectedFood
    ? scaleCatalogFoodMacros(selectedFood, activeServingGrams, quantity)
    : null;

  if (!open) {
    return null;
  }

  function handleChooseFood(food: FoodCatalogItem) {
    if (
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement.tagName === 'INPUT'
    ) {
      document.activeElement.blur();
    }
    setSelectedFood(food);
    const defaultIdx = food.commonServings.findIndex((s) => s.isDefault);
    setServingIndex(defaultIdx >= 0 ? defaultIdx : 0);
    setQuantity(1);
    setCustomGrams('100');
  }

  function handleConfirmSelection() {
    if (!selectedFood || !scaledPreview) return;
    onSelectFood({
      catalogItem: selectedFood,
      servingLabel: activeServingLabel,
      servingUnit: activeServingUnit,
      servingGrams: activeServingGrams,
      quantity,
      ...scaledPreview,
    });
    setSelectedFood(null);
    onClose();
  }

  async function handleCreateCustomFood(e: React.FormEvent) {
    e.preventDefault();
    setCustomFormError(null);

    const parsed = CreateCustomFoodPayloadSchema.safeParse({
      name: customName,
      aliases: customRegionalName.trim() ? [customRegionalName.trim()] : undefined,
      cuisine: customCuisine,
      category: customCategory,
      caloriesPer100g: Number(customCalories),
      proteinPer100g: Number(customProtein),
      carbsPer100g: Number(customCarbs),
      fatPer100g: Number(customFat),
      fiberPer100g: customFiber.trim() === '' ? null : Number(customFiber),
      commonServings: [
        {
          label: customServingLabel.trim() || '1 serving',
          unit: customServingUnit.trim() || 'serving',
          grams: Number(customServingGrams) || 100,
          isDefault: true,
        },
      ],
    });

    if (!parsed.success) {
      setCustomFormError(parsed.error.issues[0]?.message ?? 'Invalid custom food details');
      return;
    }

    try {
      const created = await createCustomFoodMutation.mutateAsync(parsed.data);
      setCustomName('');
      setCustomRegionalName('');
      setCustomCalories('');
      setCustomProtein('');
      setCustomCarbs('');
      setCustomFat('');
      setCustomFiber('');
      setShowCustomForm(false);
      setActiveTab('custom');
      handleChooseFood(created);
    } catch (err) {
      setCustomFormError(
        err instanceof Error ? err.message : 'Unable to save custom food',
      );
    }
  }

  return (
    <ModalViewportShell ariaLabel={title} panelClassName="max-w-2xl">
      {/* Pinned Top Chrome (stays fixed & compact above mobile keyboard) */}
      <div className="shrink-0 space-y-2.5 border-b border-[var(--border-subtle)] px-3.5 py-2.5 sm:px-4 sm:py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">
              {title}
            </h2>
            <p className="hidden text-[11px] text-[var(--text-secondary)] sm:block">
              Reference portion estimates · vary by home preparation
            </p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setShowCustomForm((prev) => !prev)}
              className="px-2.5 text-xs sm:px-3"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Custom
            </ActionButton>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close food search"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            maxLength={80}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search Tamil dishes, podi dosa, fruits, idli, vada, dal, chicken..."
            aria-label="Search food catalog"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-10 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          {searchInput && (
            <button
              type="button"
              aria-label="Clear search query"
              onClick={() => {
                setSearchInput('');
                setDebouncedQuery('');
                setPageOffset(0);
              }}
              className="absolute right-1.5 top-1/2 inline-flex min-h-[36px] min-w-[36px] -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Compact Single-Row Scrollable Tabs */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&>*]:shrink-0"
          role="tablist"
          aria-label="Food catalog tabs"
        >
          {SEARCH_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  setPageOffset(0);
                  setSelectedFood(null);
                }}
                className={cn(
                  'min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-colors sm:min-h-[42px]',
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Compact Single-Row Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&>*]:shrink-0">
          {activeTab === 'indian' && (
            <select
              value={indianFilter}
              onChange={(e) => {
                setIndianFilter(e.target.value as 'ALL_INDIAN' | FoodCuisine);
                setPageOffset(0);
              }}
              aria-label="Indian regional cuisine filter"
              className="min-h-[38px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--text-primary)] sm:min-h-[42px] sm:px-3"
            >
              <option value="ALL_INDIAN">All Indian Cuisines</option>
              <option value="NORTH_INDIAN">North Indian</option>
              <option value="SOUTH_INDIAN">South Indian</option>
              <option value="PAN_INDIAN">Pan-Indian</option>
            </select>
          )}

          <select
            value={dietaryTag}
            onChange={(e) => {
              setDietaryTag(e.target.value);
              setPageOffset(0);
            }}
            aria-label="Dietary tag filter"
            className="min-h-[38px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--text-primary)] sm:min-h-[42px] sm:px-3"
          >
            <option value="">All Dietary Tags</option>
            {DIETARY_TAG_OPTIONS.map((tag) => (
              <option key={tag} value={tag}>
                {formatDietaryTagLabel(tag)}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-pressed={respectProfile}
            onClick={() => {
              setRespectProfile((prev) => !prev);
              setPageOffset(0);
            }}
            className={cn(
              'inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium sm:min-h-[42px]',
              respectProfile
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
            )}
          >
            {respectProfile && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            Safe for my profile
          </button>
        </div>
      </div>

      {/* Scrollable Results & Controls Area */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3.5 sm:space-y-4 sm:p-4">
          {showCustomForm && (
            <form
              onSubmit={handleCreateCustomFood}
              className="space-y-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Create Private Custom Food</h3>
                <StatusBadge tone="neutral">Per 100g</StatusBadge>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Food name (e.g., Home Moong Dal)"
                  aria-label="Custom food name"
                  className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  maxLength={100}
                  value={customRegionalName}
                  onChange={(e) => setCustomRegionalName(e.target.value)}
                  placeholder="Regional name (optional)"
                  aria-label="Regional name"
                  className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
                <select
                  value={customCuisine}
                  onChange={(e) => setCustomCuisine(e.target.value as FoodCuisine)}
                  aria-label="Custom food cuisine"
                  className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  {FOOD_CUISINE_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {formatCuisineLabel(c)}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Category (e.g., Dal & Legumes)"
                  aria-label="Category"
                  className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
                <input
                  type="number"
                  min={0}
                  max={1200}
                  step="any"
                  required
                  value={customCalories}
                  onChange={(e) => setCustomCalories(e.target.value)}
                  placeholder="Calories / 100g"
                  aria-label="Calories per 100g"
                  className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  required
                  value={customProtein}
                  onChange={(e) => setCustomProtein(e.target.value)}
                  placeholder="Protein (g) / 100g"
                  aria-label="Protein per 100g"
                  className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  required
                  value={customCarbs}
                  onChange={(e) => setCustomCarbs(e.target.value)}
                  placeholder="Carbs (g) / 100g"
                  aria-label="Carbs per 100g"
                  className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  required
                  value={customFat}
                  onChange={(e) => setCustomFat(e.target.value)}
                  placeholder="Fat (g) / 100g"
                  aria-label="Fat per 100g"
                  className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={customFiber}
                  onChange={(e) => setCustomFiber(e.target.value)}
                  placeholder="Fiber / 100g (optional)"
                  aria-label="Fiber per 100g"
                  className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    value={customServingLabel}
                    onChange={(e) => setCustomServingLabel(e.target.value)}
                    placeholder="Label"
                    aria-label="Default serving label"
                    className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                  />
                  <input
                    type="text"
                    value={customServingUnit}
                    onChange={(e) => setCustomServingUnit(e.target.value)}
                    placeholder="Unit"
                    aria-label="Default serving unit"
                    className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={customServingGrams}
                    onChange={(e) => setCustomServingGrams(e.target.value)}
                    placeholder="Grams"
                    aria-label="Default serving grams"
                    className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                  />
                </div>
              </div>
              {customFormError && (
                <p role="alert" className="text-xs text-[var(--status-danger)]">
                  {customFormError}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <ActionButton
                  type="submit"
                  loading={createCustomFoodMutation.isPending}
                >
                  Save Custom Food
                </ActionButton>
                <ActionButton
                  type="button"
                  variant="ghost"
                  onClick={() => setShowCustomForm(false)}
                >
                  Cancel
                </ActionButton>
              </div>
            </form>
          )}

          {/* Portion & Quantity Picker for Selected Food */}
          {selectedFood && scaledPreview && (
            <div className="space-y-3 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-elevated)] p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {selectedFood.name}
                  </p>
                  {selectedFood.regionalName && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {selectedFood.regionalName}
                    </p>
                  )}
                </div>
                {onRequestSwap && (
                  <ActionButton
                    type="button"
                    variant="secondary"
                    onClick={() => onRequestSwap(selectedFood, scaledPreview.totalGrams)}
                    className="px-3 text-xs"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    Find Swap
                  </ActionButton>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor="serving-preset-select"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Household Portion
                  </label>
                  <select
                    id="serving-preset-select"
                    value={servingIndex}
                    onChange={(e) => setServingIndex(Number(e.target.value))}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    {servingPresets.map((preset, idx) => (
                      <option key={`${preset.label}-${idx}`} value={idx}>
                        {preset.grams > 0
                          ? `${preset.label} (${preset.grams}g)`
                          : 'Custom grams (g)'}
                      </option>
                    ))}
                  </select>
                </div>

                {activePreset?.grams === 0 ? (
                  <div className="space-y-1">
                    <label
                      htmlFor="custom-serving-grams"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Grams (g)
                    </label>
                    <input
                      id="custom-serving-grams"
                      type="number"
                      min={1}
                      max={5000}
                      value={customGrams}
                      onChange={(e) => setCustomGrams(e.target.value)}
                      className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <span className="block text-xs font-medium text-[var(--text-secondary)]">
                      Quantity
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() =>
                          setQuantity((q) => Math.max(0.25, Number((q - 0.5).toFixed(2))))
                        }
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <input
                        type="number"
                        min={0.25}
                        max={20}
                        step="0.25"
                        aria-label="Serving quantity"
                        value={quantity}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          if (Number.isFinite(next) && next > 0) {
                            setQuantity(Math.min(20, next));
                          }
                        }}
                        className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-center text-sm font-semibold text-[var(--text-primary)]"
                      />
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() =>
                          setQuantity((q) => Math.min(20, Number((q + 0.5).toFixed(2))))
                        }
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_QUANTITIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuantity(q)}
                    className={cn(
                      'tabular-nums min-h-[44px] rounded-xl border px-3 text-xs font-medium',
                      quantity === q
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                    )}
                  >
                    {q}x
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--bg-surface)] p-3 text-xs sm:grid-cols-5">
                <div>
                  <span className="text-[var(--text-secondary)]">Total</span>
                  <p className="tabular-nums font-semibold">{scaledPreview.totalGrams}g</p>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)]">Calories</span>
                  <p className="tabular-nums font-semibold">{scaledPreview.calories} kcal</p>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)]">Protein</span>
                  <p className="tabular-nums font-semibold">{scaledPreview.protein}g</p>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)]">Carbs</span>
                  <p className="tabular-nums font-semibold">{scaledPreview.carbs}g</p>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)]">Fiber</span>
                  <p className="tabular-nums font-semibold">
                    {formatNullableNutrient(scaledPreview.fiber, 'g', 1)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <ActionButton type="button" onClick={handleConfirmSelection}>
                  {actionLabel}
                </ActionButton>
                <ActionButton
                  type="button"
                  variant="ghost"
                  onClick={() => setSelectedFood(null)}
                >
                  Change Food
                </ActionButton>
              </div>
            </div>
          )}

          {/* Results List */}
          {searchQuery.isError && (
            <ErrorBanner
              message={searchQuery.error.message}
              onRetry={() => searchQuery.refetch()}
            />
          )}

          {searchQuery.isLoading ? (
            <CardSkeleton lines={4} />
          ) : items.length === 0 ? (
            <HonestEmptyState
              title="No matching foods found"
              description="Try another English or regional search term, clear filters, or create a private custom food."
              action={
                <ActionButton
                  type="button"
                  variant="secondary"
                  onClick={() => setShowCustomForm(true)}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create Custom Food
                </ActionButton>
              }
            />
          ) : (
            <>
            <ul className="space-y-2" aria-label="Food search results">
              {items.map((food) => {
                const defaultServing =
                  food.commonServings.find((s) => s.isDefault) ??
                  food.commonServings[0] ?? {
                    label: '100g',
                    unit: 'g',
                    grams: 100,
                  };
                const preview = scaleCatalogFoodMacros(food, defaultServing.grams, 1);
                const isCustom = food.createdByUserId !== null;
                const isSelected = selectedFood?.id === food.id;

                return (
                  <li
                    key={food.id}
                    className={cn(
                      'rounded-xl border p-3 transition-colors',
                      isSelected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/8'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleChooseFood(food)}
                        className="min-h-[44px] min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {food.name}
                          </span>
                          <StatusBadge tone="neutral">
                            {formatCuisineLabel(food.cuisine)}
                          </StatusBadge>
                          {food.isVerified && (
                            <StatusBadge tone="success">Verified</StatusBadge>
                          )}
                          {isCustom && <StatusBadge tone="info">Custom</StatusBadge>}
                        </div>
                        {(food.regionalName || food.aliases.length > 0) && (
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {food.regionalName ?? food.aliases.slice(0, 3).join(' · ')}
                          </p>
                        )}
                        <p className="tabular-nums mt-1 text-xs text-[var(--text-secondary)]">
                          {defaultServing.label} ({defaultServing.grams}g) ·{' '}
                          {preview.calories} kcal · P {preview.protein}g · C{' '}
                          {preview.carbs}g · F {preview.fat}g
                        </p>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        {onRequestSwap && (
                          <button
                            type="button"
                            onClick={() => onRequestSwap(food, defaultServing.grams)}
                            aria-label={`Find swap for ${food.name}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                          >
                            <ArrowLeftRight className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={
                            food.isFavorite
                              ? `Remove ${food.name} from favorites`
                              : `Add ${food.name} to favorites`
                          }
                          aria-pressed={Boolean(food.isFavorite)}
                          onClick={() =>
                            toggleFavoriteMutation.mutate({
                              foodItemId: food.id,
                              isFavorite: !food.isFavorite,
                            })
                          }
                          className={cn(
                            'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl hover:bg-[var(--bg-surface)]',
                            food.isFavorite
                              ? 'text-[var(--status-warning)]'
                              : 'text-[var(--text-muted)]',
                          )}
                        >
                          <Star
                            className="h-4 w-4"
                            fill={food.isFavorite ? 'currentColor' : 'none'}
                          />
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            aria-label={`Delete custom food ${food.name}`}
                            disabled={deleteCustomFoodMutation.isPending}
                            onClick={() => deleteCustomFoodMutation.mutate(food.id)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--status-danger)] hover:bg-[var(--bg-surface)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            {(searchQuery.data?.meta.total ?? items.length) > items.length ||
            pageOffset > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <p className="text-xs text-[var(--text-secondary)]">
                  Showing {pageOffset + 1}–{pageOffset + items.length} of{' '}
                  {searchQuery.data?.meta.total ?? items.length} foods
                </p>
                <div className="flex items-center gap-2">
                  <ActionButton
                    type="button"
                    variant="secondary"
                    disabled={pageOffset === 0}
                    onClick={() => setPageOffset((prev) => Math.max(0, prev - 50))}
                  >
                    Previous
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant="secondary"
                    disabled={
                      pageOffset + items.length >=
                      (searchQuery.data?.meta.total ?? items.length)
                    }
                    onClick={() => setPageOffset((prev) => prev + 50)}
                  >
                    Next Page
                  </ActionButton>
                </div>
              </div>
            ) : null}
            </>
          )}
      </div>
    </ModalViewportShell>
  );
}
