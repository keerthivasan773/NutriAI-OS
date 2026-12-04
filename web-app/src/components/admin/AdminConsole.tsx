'use client';

import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import {
  useAdminAiUsageQuery,
  useAdminAuditLogsQuery,
  useAdminExercisesQuery,
  useAdminFoodsQuery,
  useAdminMutations,
  useAdminOverviewQuery,
  useAdminUsersQuery,
} from '@/hooks/use-phase7';

type AdminTab = 'overview' | 'users' | 'catalog' | 'telemetry';

export function AdminConsole({ currentUserId }: { currentUserId: string }) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [userSearch, setUserSearch] = useState('');
  const [includeDeleted, setIncludeDeleted] = useState(false);

  const [catalogKind, setCatalogKind] = useState<'FOODS' | 'EXERCISES'>('FOODS');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogScope, setCatalogScope] = useState<'ALL' | 'GLOBAL' | 'CUSTOM'>('ALL');
  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodKcal, setNewFoodKcal] = useState('180');
  const [newFoodProtein, setNewFoodProtein] = useState('12');
  const [newFoodCarbs, setNewFoodCarbs] = useState('22');
  const [newFoodFat, setNewFoodFat] = useState('4');
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState('Back');
  const [newExEquipment, setNewExEquipment] = useState('DUMBBELLS');
  const [newExPattern, setNewExPattern] = useState<'PUSH' | 'PULL' | 'LEGS' | 'CORE' | 'CARDIO'>('PULL');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const overviewQuery = useAdminOverviewQuery(activeTab === 'overview');
  const usersQuery = useAdminUsersQuery(
    { q: userSearch, includeDeleted },
    activeTab === 'users',
  );
  const foodsQuery = useAdminFoodsQuery(
    { q: catalogSearch, scope: catalogScope },
    activeTab === 'catalog' && catalogKind === 'FOODS',
  );
  const exercisesQuery = useAdminExercisesQuery(
    { q: catalogSearch, scope: catalogScope },
    activeTab === 'catalog' && catalogKind === 'EXERCISES',
  );
  const aiUsageQuery = useAdminAiUsageQuery(30, activeTab === 'telemetry');
  const auditLogsQuery = useAdminAuditLogsQuery(activeTab === 'telemetry');

  const mutations = useAdminMutations();

  async function runCatalogAction(
    action: () => Promise<unknown>,
    successMessage: string,
    fallbackError: string,
  ) {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await action();
      setFeedback(successMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : fallbackError);
    }
  }

  async function handleCreateFood(e: React.FormEvent) {
    e.preventDefault();
    if (!newFoodName.trim()) return;
    setErrorMsg(null);
    setFeedback(null);
    try {
      await mutations.createFood.mutateAsync({
        name: newFoodName.trim(),
        caloriesPer100g: Math.max(0, Number(newFoodKcal) || 0),
        proteinPer100g: Math.max(0, Number(newFoodProtein) || 0),
        carbsPer100g: Math.max(0, Number(newFoodCarbs) || 0),
        fatPer100g: Math.max(0, Number(newFoodFat) || 0),
      });
      setNewFoodName('');
      setFeedback('Created verified global food item and recorded audit log.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create food item.');
    }
  }

  async function handleCreateExercise(e: React.FormEvent) {
    e.preventDefault();
    if (!newExName.trim()) return;
    setErrorMsg(null);
    setFeedback(null);
    try {
      await mutations.createExercise.mutateAsync({
        name: newExName.trim(),
        primaryMuscle: newExMuscle.trim() || 'Full Body',
        equipment: newExEquipment.trim() || 'DUMBBELLS',
        movementPattern: newExPattern,
      });
      setNewExName('');
      setFeedback('Created verified global exercise item and recorded audit log.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create exercise item.');
    }
  }

  return (
    <div className="space-y-5 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Platform Admin Console</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            RBAC Governance (M15), catalog curation, aggregate AI cost &amp; audit trail
          </p>
        </div>
        <StatusBadge tone="info">
          <ShieldCheck className="mr-1 inline h-3.5 w-3.5" />
          ADMIN SESSION
        </StatusBadge>
      </div>

      <div
        role="tablist"
        aria-label="Admin sections"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 sm:grid-cols-4"
      >
        {(
          [
            ['overview', 'Overview'],
            ['users', 'Users & Tiers'],
            ['catalog', 'Catalog Curation'],
            ['telemetry', 'AI & Audit Logs'],
          ] as Array<[AdminTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => {
              setFeedback(null);
              setErrorMsg(null);
              setActiveTab(key);
            }}
            className={`min-h-[44px] rounded-xl px-3 text-xs font-semibold transition ${
              activeTab === key
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <p role="status" className="text-xs font-medium text-[var(--status-success)]">
          {feedback}
        </p>
      )}
      {errorMsg && <ErrorBanner message={errorMsg} />}

      {activeTab === 'overview' && (
        overviewQuery.isLoading ? (
          <CardSkeleton lines={4} />
        ) : overviewQuery.isError ? (
          <ErrorBanner
            message={overviewQuery.error.message}
            onRetry={() => overviewQuery.refetch()}
          />
        ) : (
          overviewQuery.data && (
            <div className="grid gap-4 sm:grid-cols-2">
              <SpecularCard className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Users className="h-4 w-4 text-[var(--accent-primary)]" />
                    Users
                  </span>
                  <StatusBadge tone="success">
                    DB: {overviewQuery.data.databaseStatus}
                  </StatusBadge>
                </div>
                <p className="tabular-nums text-2xl font-bold">
                  {overviewQuery.data.users.active}{' '}
                  <span className="text-xs font-normal text-[var(--text-secondary)]">
                    active / {overviewQuery.data.users.total} total
                  </span>
                </p>
                <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                  PRO: {overviewQuery.data.users.pro} · Admins:{' '}
                  {overviewQuery.data.users.admin} · Deleted:{' '}
                  {overviewQuery.data.users.deleted}
                </p>
              </SpecularCard>

              <SpecularCard className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Database className="h-4 w-4 text-[var(--accent-primary)]" />
                    Curated Catalogs
                  </span>
                  <StatusBadge tone="neutral">
                    Syncs (7d): {overviewQuery.data.wearableSyncs7d}
                  </StatusBadge>
                </div>
                <p className="tabular-nums text-2xl font-bold">
                  {overviewQuery.data.catalogs.globalFoods +
                    overviewQuery.data.catalogs.globalExercises}{' '}
                  <span className="text-xs font-normal text-[var(--text-secondary)]">
                    global verified items
                  </span>
                </p>
                <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                  Foods: {overviewQuery.data.catalogs.globalFoods} global /{' '}
                  {overviewQuery.data.catalogs.customFoods} custom · Exercises:{' '}
                  {overviewQuery.data.catalogs.globalExercises} global /{' '}
                  {overviewQuery.data.catalogs.customExercises} custom
                </p>
              </SpecularCard>

              <SpecularCard className="space-y-2 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
                    AI Engine Usage &amp; Cost Telemetry
                  </span>
                  <StatusBadge tone="neutral">
                    Audit entries: {overviewQuery.data.auditLogsTotal}
                  </StatusBadge>
                </div>
                <div className="grid gap-3 pt-1 sm:grid-cols-3">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                    <p className="text-[11px] text-[var(--text-secondary)]">24h Requests</p>
                    <p className="tabular-nums text-lg font-bold">
                      {overviewQuery.data.aiTelemetry.requests24h}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                    <p className="text-[11px] text-[var(--text-secondary)]">30d Requests</p>
                    <p className="tabular-nums text-lg font-bold">
                      {overviewQuery.data.aiTelemetry.requests30d}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                    <p className="text-[11px] text-[var(--text-secondary)]">30d Est. Spend</p>
                    <p className="tabular-nums text-lg font-bold">
                      ${overviewQuery.data.aiTelemetry.cost30dUsd.toFixed(4)}
                    </p>
                  </div>
                </div>
              </SpecularCard>
            </div>
          )
        )
      )}

      {activeTab === 'users' && (
        <SpecularCard className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="search"
                aria-label="Search users"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by email or name..."
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-9 pr-3 text-sm text-[var(--text-primary)]"
              />
            </div>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={includeDeleted}
                onChange={(e) => setIncludeDeleted(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
              Show Soft-Deleted
            </label>
          </div>

          {usersQuery.isLoading ? (
            <CardSkeleton lines={4} />
          ) : usersQuery.isError ? (
            <ErrorBanner
              message={usersQuery.error.message}
              onRetry={() => usersQuery.refetch()}
            />
          ) : (
            <div className="space-y-2.5">
              {(usersQuery.data?.items ?? []).map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {u.name}
                        </span>
                        <StatusBadge tone={u.role === 'ADMIN' ? 'info' : 'neutral'}>
                          {u.role}
                        </StatusBadge>
                        <StatusBadge tone={u.planTier === 'PRO' ? 'success' : 'neutral'}>
                          {u.planTier}
                        </StatusBadge>
                        {u.isDeleted && <StatusBadge tone="danger">DELETED</StatusBadge>}
                      </div>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {u.email}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <ActionButton
                        type="button"
                        variant="secondary"
                        disabled={mutations.updateUser.isPending}
                        onClick={async () => {
                          setErrorMsg(null);
                          try {
                            await mutations.updateUser.mutateAsync({
                              id: u.id,
                              input: {
                                planTier: u.planTier === 'PRO' ? 'FREE' : 'PRO',
                              },
                            });
                            setFeedback(`Updated ${u.email} tier cleanly.`);
                          } catch (err) {
                            setErrorMsg(
                              err instanceof Error ? err.message : 'Update failed.',
                            );
                          }
                        }}
                      >
                        {u.planTier === 'PRO' ? 'Set FREE' : 'Upgrade PRO'}
                      </ActionButton>
                      <ActionButton
                        type="button"
                        variant="secondary"
                        disabled={isSelf || mutations.updateUser.isPending}
                        onClick={async () => {
                          setErrorMsg(null);
                          try {
                            await mutations.updateUser.mutateAsync({
                              id: u.id,
                              input: { isDeleted: !u.isDeleted },
                            });
                            setFeedback(
                              u.isDeleted
                                ? `Restored ${u.email}.`
                                : `Soft-deleted ${u.email}.`,
                            );
                          } catch (err) {
                            setErrorMsg(
                              err instanceof Error ? err.message : 'Action failed.',
                            );
                          }
                        }}
                      >
                        {u.isDeleted ? 'Restore' : 'Soft Delete'}
                      </ActionButton>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SpecularCard>
      )}

      {activeTab === 'catalog' && (
        <div className="space-y-4">
          <SpecularCard className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                {(['FOODS', 'EXERCISES'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setCatalogKind(kind)}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold ${
                      catalogKind === kind
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {kind === 'FOODS' ? 'Foods Catalog' : 'Exercises Catalog'}
                  </button>
                ))}
              </div>
              <select
                aria-label="Catalog scope filter"
                value={catalogScope}
                onChange={(e) =>
                  setCatalogScope(e.target.value as 'ALL' | 'GLOBAL' | 'CUSTOM')
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs text-[var(--text-primary)]"
              >
                <option value="ALL">All Entries</option>
                <option value="CUSTOM">Community Custom</option>
                <option value="GLOBAL">Global Only</option>
              </select>
            </div>

            <input
              type="search"
              aria-label="Search catalog items"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder={`Search ${catalogKind.toLowerCase()}...`}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </SpecularCard>

          {catalogKind === 'FOODS' ? (
            <>
              <SpecularCard className="space-y-3">
                <h3 className="text-sm font-semibold">Add Curated Global Food</h3>
                <form onSubmit={handleCreateFood} className="grid gap-2 sm:grid-cols-7">
                  <input
                    type="text"
                    aria-label="New global food name"
                    required
                    placeholder="Food Name"
                    value={newFoodName}
                    onChange={(e) => setNewFoodName(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm sm:col-span-2"
                  />
                  <input
                    type="number"
                    aria-label="Calories per 100g"
                    required
                    min={0}
                    max={1000}
                    step="0.1"
                    value={newFoodKcal}
                    onChange={(e) => setNewFoodKcal(e.target.value)}
                    className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs"
                  />
                  <input
                    type="number"
                    aria-label="Protein per 100g"
                    required
                    min={0}
                    max={100}
                    step="0.1"
                    value={newFoodProtein}
                    onChange={(e) => setNewFoodProtein(e.target.value)}
                    className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs"
                  />
                  <input
                    type="number"
                    aria-label="Carbs per 100g"
                    required
                    min={0}
                    max={100}
                    step="0.1"
                    value={newFoodCarbs}
                    onChange={(e) => setNewFoodCarbs(e.target.value)}
                    className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs"
                  />
                  <input
                    type="number"
                    aria-label="Fat per 100g"
                    required
                    min={0}
                    max={100}
                    step="0.1"
                    value={newFoodFat}
                    onChange={(e) => setNewFoodFat(e.target.value)}
                    className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs"
                  />
                  <ActionButton type="submit" disabled={mutations.createFood.isPending}>
                    <Plus className="h-4 w-4" />
                    Add
                  </ActionButton>
                </form>
              </SpecularCard>

              {foodsQuery.isLoading ? (
                <CardSkeleton lines={3} />
              ) : foodsQuery.isError ? (
                <ErrorBanner
                  message={
                    foodsQuery.error instanceof Error
                      ? foodsQuery.error.message
                      : 'Failed to load foods catalog.'
                  }
                  onRetry={() => void foodsQuery.refetch()}
                />
              ) : (
                <SpecularCard className="space-y-2.5">
                  {(foodsQuery.data?.items ?? []).length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      No matching foods found in the catalog.
                    </p>
                  ) : (
                    (foodsQuery.data?.items ?? []).map((f) => (
                      <div
                        key={f.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold">{f.name}</span>
                            <StatusBadge tone={f.isVerified ? 'success' : 'warning'}>
                              {f.isVerified ? 'Verified' : 'Unverified'}
                            </StatusBadge>
                            {f.isCustom && <StatusBadge tone="neutral">Custom</StatusBadge>}
                          </div>
                          <p className="tabular-nums text-[var(--text-secondary)]">
                            {f.caloriesPer100g} kcal · P {f.proteinPer100g}g · C{' '}
                            {f.carbsPer100g}g · F {f.fatPer100g}g
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {(f.isCustom || !f.isVerified) && (
                            <ActionButton
                              type="button"
                              variant="secondary"
                              disabled={
                                mutations.updateFood.isPending || mutations.deleteFood.isPending
                              }
                              onClick={() =>
                                void runCatalogAction(
                                  () =>
                                    mutations.updateFood.mutateAsync({
                                      id: f.id,
                                      input: { promoteToGlobal: true },
                                    }),
                                  `Promoted ${f.name} to verified global food catalog.`,
                                  'Unable to promote food item.',
                                )
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Verify Global
                            </ActionButton>
                          )}
                          <button
                            type="button"
                            aria-label={`Delete ${f.name}`}
                            disabled={
                              mutations.updateFood.isPending || mutations.deleteFood.isPending
                            }
                            onClick={() =>
                              void runCatalogAction(
                                () => mutations.deleteFood.mutateAsync(f.id),
                                `Deleted food item ${f.name} and recorded audit log.`,
                                'Unable to delete food item.',
                              )
                            }
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--status-danger)] disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </SpecularCard>
              )}
            </>
          ) : (
            <>
              <SpecularCard className="space-y-3">
                <h3 className="text-sm font-semibold">Add Curated Global Exercise</h3>
                <form onSubmit={handleCreateExercise} className="grid gap-2 sm:grid-cols-6">
                  <input
                    type="text"
                    aria-label="New global exercise name"
                    required
                    placeholder="Exercise Name"
                    value={newExName}
                    onChange={(e) => setNewExName(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm sm:col-span-2"
                  />
                  <input
                    type="text"
                    aria-label="Primary muscle"
                    required
                    value={newExMuscle}
                    onChange={(e) => setNewExMuscle(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs"
                  />
                  <input
                    type="text"
                    aria-label="Equipment"
                    required
                    value={newExEquipment}
                    onChange={(e) => setNewExEquipment(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs"
                  />
                  <select
                    aria-label="Movement pattern"
                    value={newExPattern}
                    onChange={(e) =>
                      setNewExPattern(
                        e.target.value as 'PUSH' | 'PULL' | 'LEGS' | 'CORE' | 'CARDIO',
                      )
                    }
                    className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs"
                  >
                    {['PUSH', 'PULL', 'LEGS', 'CORE', 'CARDIO'].map((pat) => (
                      <option key={pat} value={pat}>
                        {pat}
                      </option>
                    ))}
                  </select>
                  <ActionButton type="submit" disabled={mutations.createExercise.isPending}>
                    <Plus className="h-4 w-4" />
                    Add
                  </ActionButton>
                </form>
              </SpecularCard>

              {exercisesQuery.isLoading ? (
                <CardSkeleton lines={3} />
              ) : exercisesQuery.isError ? (
                <ErrorBanner
                  message={
                    exercisesQuery.error instanceof Error
                      ? exercisesQuery.error.message
                      : 'Failed to load exercises catalog.'
                  }
                  onRetry={() => void exercisesQuery.refetch()}
                />
              ) : (
                <SpecularCard className="space-y-2.5">
                  {(exercisesQuery.data?.items ?? []).length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      No matching exercises found in the catalog.
                    </p>
                  ) : (
                    (exercisesQuery.data?.items ?? []).map((ex) => (
                      <div
                        key={ex.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold">{ex.name}</span>
                            <StatusBadge tone={ex.isVerified ? 'success' : 'warning'}>
                              {ex.isVerified ? 'Verified' : 'Unverified'}
                            </StatusBadge>
                          </div>
                          <p className="text-[var(--text-secondary)]">
                            {ex.primaryMuscle} · {ex.equipment} · {ex.movementPattern}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {(ex.isCustom || !ex.isVerified) && (
                            <ActionButton
                              type="button"
                              variant="secondary"
                              disabled={
                                mutations.updateExercise.isPending ||
                                mutations.deleteExercise.isPending
                              }
                              onClick={() =>
                                void runCatalogAction(
                                  () =>
                                    mutations.updateExercise.mutateAsync({
                                      id: ex.id,
                                      input: { promoteToGlobal: true },
                                    }),
                                  `Promoted ${ex.name} to verified global exercise catalog.`,
                                  'Unable to promote exercise item.',
                                )
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Verify Global
                            </ActionButton>
                          )}
                          <button
                            type="button"
                            aria-label={`Delete ${ex.name}`}
                            disabled={
                              mutations.updateExercise.isPending ||
                              mutations.deleteExercise.isPending
                            }
                            onClick={() =>
                              void runCatalogAction(
                                () => mutations.deleteExercise.mutateAsync(ex.id),
                                `Deleted exercise item ${ex.name} and recorded audit log.`,
                                'Unable to delete exercise item.',
                              )
                            }
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--status-danger)] disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </SpecularCard>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'telemetry' && (
        <div className="space-y-4">
          {aiUsageQuery.isLoading ? (
            <CardSkeleton lines={3} />
          ) : aiUsageQuery.isError ? (
            <ErrorBanner
              message={
                aiUsageQuery.error instanceof Error
                  ? aiUsageQuery.error.message
                  : 'Failed to load AI usage telemetry.'
              }
              onRetry={() => void aiUsageQuery.refetch()}
            />
          ) : (
            <SpecularCard className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">30-Day AI Feature Breakdown</h3>
                <StatusBadge tone="info">
                  ${aiUsageQuery.data?.totals.estimatedCostUsd.toFixed(4) ?? '0.0000'}
                </StatusBadge>
              </div>
              {(aiUsageQuery.data?.byFeature ?? []).length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  No AI requests logged in this window.
                </p>
              ) : (
                <div className="space-y-2">
                  {aiUsageQuery.data?.byFeature.map((row) => (
                    <div
                      key={row.featureType}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold">{row.featureType}</span>
                      <span className="tabular-nums text-[var(--text-secondary)]">
                        {row.requests} reqs · {row.promptTokens + row.responseTokens} tokens · $
                        {row.estimatedCostUsd.toFixed(4)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </SpecularCard>
          )}

          {auditLogsQuery.isLoading ? (
            <CardSkeleton lines={4} />
          ) : auditLogsQuery.isError ? (
            <ErrorBanner
              message={
                auditLogsQuery.error instanceof Error
                  ? auditLogsQuery.error.message
                  : 'Failed to load immutable admin audit logs.'
              }
              onRetry={() => void auditLogsQuery.refetch()}
            />
          ) : (
            <SpecularCard className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <Activity className="h-4 w-4 text-[var(--accent-primary)]" />
                  Immutable Admin Audit Logs
                </h3>
                <StatusBadge tone="neutral">
                  {auditLogsQuery.data?.items.length ?? 0} recent
                </StatusBadge>
              </div>
              {(auditLogsQuery.data?.items ?? []).length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">No audit events recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {auditLogsQuery.data?.items.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <StatusBadge tone="info">{log.action}</StatusBadge>
                        <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="font-medium text-[var(--text-primary)]">{log.summary}</p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Actor: {log.actorEmail} · Target: {log.targetType}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </SpecularCard>
          )}
        </div>
      )}
    </div>
  );
}
