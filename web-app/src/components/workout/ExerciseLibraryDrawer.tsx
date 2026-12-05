'use client';

import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Plus, Search, Trash2, X } from 'lucide-react';
import {
  ActionButton,
  ErrorBanner,
  StatusBadge,
} from '@/components/ui/primitives';
import { ModalViewportShell } from '@/components/ui/modal-shell';
import { useExerciseCatalog } from '@/hooks/use-workouts';
import { cn } from '@/lib/utils';
import {
  AVAILABLE_EQUIPMENT_OPTIONS,
  type CreateCustomExercisePayload,
  type ExerciseCatalogItem,
  type ExerciseMovementPattern,
} from '@/lib/contracts/api';

const PAGE_SIZE = 50;

interface ExerciseLibraryDrawerProps {
  open: boolean;
  onClose: () => void;
  onSelectExercise: (item: ExerciseCatalogItem) => void;
  onCreateCustomExercise: (
    payload: CreateCustomExercisePayload,
  ) => Promise<ExerciseCatalogItem>;
  onDeleteCustomExercise: (id: string) => Promise<void>;
}

const PATTERN_TABS: Array<{ label: string; value: ExerciseMovementPattern | '' }> = [
  { label: 'All', value: '' },
  { label: 'Push', value: 'PUSH' },
  { label: 'Pull', value: 'PULL' },
  { label: 'Legs', value: 'LEGS' },
  { label: 'Core', value: 'CORE' },
  { label: 'Cardio', value: 'CARDIO' },
];

export function ExerciseLibraryDrawer({
  open,
  onClose,
  onSelectExercise,
  onCreateCustomExercise,
  onDeleteCustomExercise,
}: ExerciseLibraryDrawerProps) {
  const [q, setQ] = useState('');
  const [movementPattern, setMovementPattern] = useState<
    ExerciseMovementPattern | ''
  >('');
  const [equipment, setEquipment] = useState('');
  const [customOnly, setCustomOnly] = useState(false);
  const [pageOffset, setPageOffset] = useState(0);
  const [expandedInstructionsId, setExpandedInstructionsId] = useState<
    string | null
  >(null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState('Chest');
  const [customEquipment, setCustomEquipment] = useState('DUMBBELLS');
  const [customPattern, setCustomPattern] =
    useState<ExerciseMovementPattern>('PUSH');
  const [customRest, setCustomRest] = useState(90);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [savingCustom, setSavingCustom] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const catalogQuery = useExerciseCatalog(
    {
      q: q.trim() || undefined,
      movementPattern: movementPattern || undefined,
      equipment: equipment || undefined,
      scope: customOnly ? 'CUSTOM' : 'ALL',
      limit: PAGE_SIZE,
      offset: pageOffset,
    },
    open,
  );

  if (!open) return null;

  const items = catalogQuery.data?.items ?? [];
  const totalMatches = catalogQuery.data?.meta?.total ?? items.length;
  const hasPrevPage = pageOffset > 0;
  const hasNextPage = pageOffset + items.length < totalMatches;

  const handleChooseExercise = (item: ExerciseCatalogItem) => {
    searchInputRef.current?.blur();
    onSelectExercise(item);
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (customName.trim().length < 2) {
      setFormError('Exercise name must be at least 2 characters.');
      return;
    }

    setSavingCustom(true);
    try {
      const created = await onCreateCustomExercise({
        name: customName.trim(),
        primaryMuscle: customMuscle.trim(),
        equipment: customEquipment,
        movementPattern: customPattern,
        defaultRestSeconds: customRest,
      });
      setCustomName('');
      setShowCustomForm(false);
      handleChooseExercise(created);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save custom exercise',
      );
    } finally {
      setSavingCustom(false);
    }
  };

  return (
    <ModalViewportShell ariaLabel="Exercise Library" panelClassName="max-w-2xl">
      {/* Pinned Top Chrome (stays compact above mobile soft keyboard) */}
      <div className="shrink-0 space-y-2 border-b border-[var(--border-subtle)] px-3.5 py-2.5 sm:px-4 sm:py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-[var(--text-primary)]">
              Exercise Library
            </h2>
            <p className="hidden text-[11px] text-[var(--text-secondary)] sm:block">
              Gym &amp; Home exercises with form cues &amp; custom entries
            </p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => {
                searchInputRef.current?.blur();
                setShowCustomForm((prev) => {
                  const next = !prev;
                  if (next) {
                    requestAnimationFrame(() => {
                      listScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                    });
                  }
                  return next;
                });
              }}
              className="px-2.5 text-xs sm:px-3"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Custom
            </ActionButton>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Exercise Library"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              <X className="h-5 w-5" />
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
            ref={searchInputRef}
            type="search"
            aria-label="Search exercise library"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPageOffset(0);
            }}
            placeholder="Search Bench, Squat, Pulldown, Plank..."
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-10 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          {q && (
            <button
              type="button"
              aria-label="Clear exercise search"
              onClick={() => {
                setQ('');
                setPageOffset(0);
              }}
              className="absolute right-1.5 top-1/2 inline-flex min-h-[36px] min-w-[36px] -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Single-Row Scrollable Pattern Tabs (never wraps on mobile) */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&>*]:shrink-0"
          role="tablist"
          aria-label="Exercise movement pattern filters"
        >
          {PATTERN_TABS.map((tab) => {
            const active = movementPattern === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setMovementPattern(tab.value);
                  setPageOffset(0);
                }}
                className={cn(
                  'min-h-[38px] rounded-xl px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:min-h-[42px]',
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Single-Row Scrollable Equipment & Custom Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&>*]:shrink-0">
          <select
            aria-label="Filter Equipment"
            value={equipment}
            onChange={(e) => {
              setEquipment(e.target.value);
              setPageOffset(0);
            }}
            className="min-h-[38px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:min-h-[42px]"
          >
            <option value="">All Equipment</option>
            {AVAILABLE_EQUIPMENT_OPTIONS.filter((e) => e !== 'FULL_GYM').map(
              (eq) => (
                <option key={eq} value={eq}>
                  {eq.replaceAll('_', ' ')}
                </option>
              ),
            )}
          </select>

          <button
            type="button"
            aria-pressed={customOnly}
            onClick={() => {
              setCustomOnly((prev) => !prev);
              setPageOffset(0);
            }}
            className={cn(
              'min-h-[38px] rounded-xl border px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:min-h-[42px]',
              customOnly
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
            )}
          >
            My Custom Only
          </button>
        </div>
      </div>

      {/* Independent Scrollable Results Container */}
      <div
        ref={listScrollRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3.5 sm:p-4"
      >
        {deleteError && <ErrorBanner message={deleteError} />}
        {showCustomForm && (
          <form
            onSubmit={handleCreateCustom}
            className="space-y-3 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--bg-elevated)] p-3.5"
          >
            <p className="text-sm font-semibold">Create Custom Exercise</p>
            {formError && <ErrorBanner message={formError} />}
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Exercise name (e.g. Zercher Split Squat)"
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
              />
              <input
                type="text"
                value={customMuscle}
                onChange={(e) => setCustomMuscle(e.target.value)}
                placeholder="Primary muscle (e.g. Quads)"
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
              />
              <select
                value={customPattern}
                onChange={(e) =>
                  setCustomPattern(e.target.value as ExerciseMovementPattern)
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
              >
                <option value="PUSH">PUSH</option>
                <option value="PULL">PULL</option>
                <option value="LEGS">LEGS</option>
                <option value="CORE">CORE</option>
                <option value="CARDIO">CARDIO</option>
              </select>
              <select
                value={customEquipment}
                onChange={(e) => setCustomEquipment(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
              >
                {AVAILABLE_EQUIPMENT_OPTIONS.filter(
                  (e) => e !== 'FULL_GYM',
                ).map((eq) => (
                  <option key={eq} value={eq}>
                    {eq.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs text-[var(--text-secondary)]">
                Default rest (sec):
                <input
                  type="number"
                  min={15}
                  max={600}
                  value={customRest}
                  onChange={(e) => setCustomRest(Number(e.target.value))}
                  className="ml-2 w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
                />
              </label>
              <ActionButton type="submit" loading={savingCustom}>
                Save &amp; Add
              </ActionButton>
            </div>
          </form>
        )}

        {catalogQuery.isError && (
          <ErrorBanner
            message={catalogQuery.error.message}
            onRetry={() => catalogQuery.refetch()}
          />
        )}

        {catalogQuery.isLoading ? (
          <div className="space-y-2">
            <div className="skeleton-shimmer h-16 rounded-xl" />
            <div className="skeleton-shimmer h-16 rounded-xl" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--text-secondary)]">
            No matching exercises found. Try clearing filters or create a
            custom exercise.
          </p>
        ) : (
          <div role="list" aria-label="Exercise search results" className="space-y-3">
            {items.map((item) => {
              const cuesOpen = expandedInstructionsId === item.id;
              return (
                <div
                  key={item.id}
                  role="listitem"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold">{item.name}</p>
                        {item.createdByUserId && (
                          <StatusBadge tone="info">Custom</StatusBadge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {item.primaryMuscle}
                        {item.secondaryMuscles.length > 0
                          ? ` + ${item.secondaryMuscles.join(', ')}`
                          : ''}{' '}
                        · {item.equipment.replaceAll('_', ' ')} ·{' '}
                        {item.movementPattern}
                      </p>
                      <p className="tabular-nums mt-0.5 text-xs text-[var(--text-muted)]">
                        Default {item.defaultSets} x {item.defaultRepMin}–
                        {item.defaultRepMax} reps · {item.defaultRestSeconds}s rest
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {item.createdByUserId && (
                        <button
                          type="button"
                          onClick={async () => {
                            setDeleteError(null);
                            try {
                              await onDeleteCustomExercise(item.id);
                            } catch (err) {
                              setDeleteError(
                                err instanceof Error
                                  ? err.message
                                  : 'Unable to delete custom exercise',
                              );
                            }
                          }}
                          aria-label={`Delete custom exercise ${item.name}`}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--status-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      <ActionButton onClick={() => handleChooseExercise(item)}>
                        Add
                      </ActionButton>
                    </div>
                  </div>

                  {item.instructions.length > 0 && (
                    <div className="mt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedInstructionsId(cuesOpen ? null : item.id)
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 px-1 text-xs font-medium text-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        {cuesOpen ? 'Hide form cues' : 'Show form cues'}
                      </button>
                      {cuesOpen && (
                        <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs text-[var(--text-secondary)]">
                          {item.instructions.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {(hasPrevPage || hasNextPage) && (
          <div className="flex items-center justify-between gap-2 pt-1">
            <ActionButton
              type="button"
              variant="secondary"
              disabled={!hasPrevPage}
              onClick={() => {
                setPageOffset((prev) => Math.max(0, prev - PAGE_SIZE));
                listScrollRef.current?.scrollTo({ top: 0 });
              }}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </ActionButton>
            <span className="tabular-nums text-xs text-[var(--text-secondary)]">
              Showing {pageOffset + 1}–{pageOffset + items.length} of {totalMatches}
            </span>
            <ActionButton
              type="button"
              variant="secondary"
              disabled={!hasNextPage}
              onClick={() => {
                setPageOffset((prev) => prev + PAGE_SIZE);
                listScrollRef.current?.scrollTo({ top: 0 });
              }}
            >
              Next Page
              <ChevronRight className="h-4 w-4" />
            </ActionButton>
          </div>
        )}
      </div>
    </ModalViewportShell>
  );
}
