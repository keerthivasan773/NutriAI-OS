'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  Bell,
  Check,
  Download,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sun,
  Target,
  User,
} from 'lucide-react';
import {
  ALLERGY_OPTIONS,
  AVAILABLE_EQUIPMENT_OPTIONS,
  DIETARY_PREFERENCE_OPTIONS,
  GOAL_RATE_BOUNDS,
  REGIONAL_CUISINE_OPTIONS,
  UpdateGoalsPayloadSchema,
  UpdateProfilePayloadSchema,
  type ActivityLevel,
  type AiCoachTone,
  type BiologicalSex,
  type ExperienceLevel,
  type TrainingEnvironment,
  type TransformationGoal,
  type TransformationGoalType,
  type UserProfile,
} from '@/lib/contracts/api';
import {
  convertLengthForDisplay,
  convertLengthToCanonicalCm,
  convertWeightForDisplay,
  convertWeightToCanonicalKg,
  extractMilestones,
  formatGoalTypeLabel,
  formatWeeklyRate,
  formatWeightValue,
  getCaloricSafetyFloor,
} from '@/lib/metabolic';
import { ApiError, nutriApi } from '@/lib/api/client';
import { useSession } from '@/hooks/use-session';
import {
  useUpdateGoalsMutation,
  useUpdateProfileMutation,
  useUserGoals,
  useUserProfile,
} from '@/hooks/use-user-profile';
import {
  useAppStore,
  type LengthUnit,
  type ThemeMode,
  type WeightUnit,
} from '@/stores/app-store';
import { usePwaInstall } from '@/components/providers';
import { cn } from '@/lib/utils';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  HonestEmptyState,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import { UnitNumberInput } from '@/components/ui/unit-number-input';
import { NotificationPreferencesPanel } from '@/components/settings/NotificationPreferencesPanel';
import { WearableSyncPanel } from '@/components/settings/WearableSyncPanel';
import { AccountPrivacyPanel } from '@/components/settings/AccountPrivacyPanel';

type SettingsTab =
  | 'profile'
  | 'goals'
  | 'preferences'
  | 'notifications'
  | 'wearables';

function formatEnumLabel(value: string): string {
  return value
    .split('_')
    .map((p) => p.charAt(0) + p.slice(1).toLowerCase())
    .join(' ');
}

interface ProfileEditorFormProps {
  initialName: string;
  initialProfile: UserProfile;
  weightUnit: WeightUnit;
  lengthUnit: LengthUnit;
}

function ProfileEditorForm({
  initialName,
  initialProfile,
  weightUnit,
  lengthUnit,
}: ProfileEditorFormProps) {
  const updateProfileMutation = useUpdateProfileMutation();
  const updateGoalsMutation = useUpdateGoalsMutation();

  const [name, setName] = useState(initialName);
  const [age, setAge] = useState<number>(initialProfile.age ?? 28);
  const [sex, setSex] = useState<BiologicalSex | null>(initialProfile.sex ?? null);
  const [heightCm, setHeightCm] = useState<number | null>(
    initialProfile.heightCm ?? 175,
  );
  const [currentWeightKg, setCurrentWeightKg] = useState<number | null>(
    initialProfile.currentWeightKg ?? 75,
  );
  const [targetWeightKg, setTargetWeightKg] = useState<number | null>(
    initialProfile.targetWeightKg ?? 70,
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    initialProfile.activityLevel ?? 'MODERATELY_ACTIVE',
  );
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    initialProfile.experienceLevel ?? 'INTERMEDIATE',
  );
  const [trainingEnvironment, setTrainingEnvironment] =
    useState<TrainingEnvironment>(
      initialProfile.trainingEnvironment ?? 'GYM',
    );
  const [availableEquipment, setAvailableEquipment] = useState<string[]>(
    initialProfile.availableEquipment ?? [],
  );
  const [dietaryPreferences, setDietaryPreferences] = useState<string[]>(
    initialProfile.dietaryPreferences ?? [],
  );
  const [allergies, setAllergies] = useState<string[]>(
    initialProfile.allergies ?? [],
  );
  const [regionalCuisine, setRegionalCuisine] = useState<string | null>(
    initialProfile.regionalCuisine ?? null,
  );
  const [sleepTargetHours, setSleepTargetHours] = useState<number>(
    initialProfile.sleepTargetHours ?? 7.5,
  );
  const [wakeTime, setWakeTime] = useState<string>(
    initialProfile.wakeTime ?? '07:00',
  );
  const [bedTime, setBedTime] = useState<string>(
    initialProfile.bedTime ?? '23:00',
  );
  const [recalculateTargets, setRecalculateTargets] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  function toggleArray(
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    value: string,
  ) {
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSavedBanner(null);

    const parsed = UpdateProfilePayloadSchema.safeParse({
      name: name.trim(),
      age: Math.trunc(age),
      sex,
      heightCm: heightCm ?? undefined,
      currentWeightKg: currentWeightKg ?? undefined,
      targetWeightKg: targetWeightKg ?? undefined,
      activityLevel,
      experienceLevel,
      trainingEnvironment,
      availableEquipment,
      dietaryPreferences,
      allergies,
      regionalCuisine: regionalCuisine || null,
      sleepTargetHours,
      wakeTime,
      bedTime,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid profile fields');
      return;
    }

    try {
      await updateProfileMutation.mutateAsync(parsed.data);
      if (recalculateTargets) {
        await updateGoalsMutation.mutateAsync({ recalculate: true });
        setSavedBanner('Profile updated and calorie/macro targets recalculated.');
      } else {
        setSavedBanner('Profile updated (existing calorie & macro targets preserved).');
      }
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Unable to save profile changes.',
      );
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <SpecularCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Biometrics &amp; Identity</h2>
          <StatusBadge tone="neutral">
            Units: {weightUnit} / {lengthUnit}
          </StatusBadge>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-name"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Display Name
            </label>
            <input
              id="settings-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-age"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Age
            </label>
            <input
              id="settings-age"
              type="number"
              min={13}
              max={100}
              required
              value={age}
              onChange={(e) => setAge(Math.trunc(Number(e.target.value)))}
              className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-sex"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Biological Sex (Optional)
            </label>
            <select
              id="settings-sex"
              value={sex ?? ''}
              onChange={(e) =>
                setSex(e.target.value ? (e.target.value as BiologicalSex) : null)
              }
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
            >
              <option value="">Unspecified (Neutral Midpoint)</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
              <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <UnitNumberInput
            id="settings-height"
            label="Height"
            required
            canonicalValue={heightCm}
            unitLabel={lengthUnit}
            toDisplay={(cm) => convertLengthForDisplay(cm, lengthUnit)}
            toCanonical={(val) => convertLengthToCanonicalCm(val, lengthUnit)}
            onChangeCanonical={setHeightCm}
          />
          <UnitNumberInput
            id="settings-current-weight"
            label="Current Weight"
            required
            canonicalValue={currentWeightKg}
            unitLabel={weightUnit}
            toDisplay={(kg) => convertWeightForDisplay(kg, weightUnit)}
            toCanonical={(val) => convertWeightToCanonicalKg(val, weightUnit)}
            onChangeCanonical={setCurrentWeightKg}
          />
          <UnitNumberInput
            id="settings-target-weight"
            label="Target Weight"
            required
            canonicalValue={targetWeightKg}
            unitLabel={weightUnit}
            toDisplay={(kg) => convertWeightForDisplay(kg, weightUnit)}
            toCanonical={(val) => convertWeightToCanonicalKg(val, weightUnit)}
            onChangeCanonical={setTargetWeightKg}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-activity"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Activity Level
            </label>
            <select
              id="settings-activity"
              value={activityLevel}
              onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
            >
              {(
                [
                  'SEDENTARY',
                  'LIGHTLY_ACTIVE',
                  'MODERATELY_ACTIVE',
                  'VERY_ACTIVE',
                  'EXTRA_ACTIVE',
                ] as ActivityLevel[]
              ).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {formatEnumLabel(lvl)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-experience"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Experience Level
            </label>
            <select
              id="settings-experience"
              value={experienceLevel}
              onChange={(e) =>
                setExperienceLevel(e.target.value as ExperienceLevel)
              }
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
            >
              {(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as ExperienceLevel[]).map(
                (lvl) => (
                  <option key={lvl} value={lvl}>
                    {formatEnumLabel(lvl)}
                  </option>
                ),
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-environment"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Training Environment
            </label>
            <select
              id="settings-environment"
              value={trainingEnvironment}
              onChange={(e) =>
                setTrainingEnvironment(e.target.value as TrainingEnvironment)
              }
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
            >
              {(['GYM', 'HOME', 'MIXED'] as TrainingEnvironment[]).map((env) => (
                <option key={env} value={env}>
                  {formatEnumLabel(env)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </SpecularCard>

      <SpecularCard className="space-y-4">
        <h2 className="text-base font-semibold">
          Equipment, Diet, Allergies &amp; Sleep
        </h2>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Available Equipment
          </p>
          <div className="flex flex-wrap gap-2">
            {AVAILABLE_EQUIPMENT_OPTIONS.map((item) => {
              const active = availableEquipment.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleArray(setAvailableEquipment, item)}
                  className={cn(
                    'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
                  )}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                  {formatEnumLabel(item)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Dietary Preferences
          </p>
          <div className="flex flex-wrap gap-2">
            {DIETARY_PREFERENCE_OPTIONS.map((pref) => {
              const active = dietaryPreferences.includes(pref);
              return (
                <button
                  key={pref}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleArray(setDietaryPreferences, pref)}
                  className={cn(
                    'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
                  )}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                  {formatEnumLabel(pref)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Allergies
          </p>
          <div className="flex flex-wrap gap-2">
            {ALLERGY_OPTIONS.map((allergy) => {
              const active = allergies.includes(allergy);
              return (
                <button
                  key={allergy}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleArray(setAllergies, allergy)}
                  className={cn(
                    'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                    active
                      ? 'border-[var(--status-warning)] bg-[var(--status-warning)]/15 text-[var(--status-warning)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
                  )}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                  {formatEnumLabel(allergy)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-cuisine"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Regional Cuisine
            </label>
            <select
              id="settings-cuisine"
              value={regionalCuisine ?? ''}
              onChange={(e) => setRegionalCuisine(e.target.value || null)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="">None</option>
              {REGIONAL_CUISINE_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {formatEnumLabel(c)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-sleep"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Sleep Target (hrs)
            </label>
            <input
              id="settings-sleep"
              type="number"
              min={4}
              max={12}
              step="0.5"
              value={sleepTargetHours}
              onChange={(e) => setSleepTargetHours(Number(e.target.value))}
              className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-wake"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Wake Time
            </label>
            <input
              id="settings-wake"
              type="time"
              value={wakeTime}
              onChange={(e) => setWakeTime(e.target.value)}
              className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-bed"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Bed Time
            </label>
            <input
              id="settings-bed"
              type="time"
              value={bedTime}
              onChange={(e) => setBedTime(e.target.value)}
              className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={recalculateTargets}
            onChange={(e) => setRecalculateTargets(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-primary)]"
          />
          <span>
            Recalculate my calorie &amp; macro targets from these updated biometrics (leave unchecked to preserve custom targets)
          </span>
        </label>

        {formError && (
          <p role="alert" className="text-xs text-[var(--status-danger)]">
            {formError}
          </p>
        )}
        {savedBanner && (
          <p role="status" className="text-xs font-medium text-[var(--status-success)]">
            {savedBanner}
          </p>
        )}

        <ActionButton
          type="submit"
          loading={updateProfileMutation.isPending || updateGoalsMutation.isPending}
        >
          Save Profile Changes
        </ActionButton>
      </SpecularCard>
    </form>
  );
}

interface GoalTargetsFormProps {
  activeGoal: TransformationGoal;
  profile: UserProfile | null;
  weightUnit: WeightUnit;
}

function GoalTargetsForm({
  activeGoal,
  profile,
  weightUnit,
}: GoalTargetsFormProps) {
  const updateGoalsMutation = useUpdateGoalsMutation();

  const [goalType, setGoalType] = useState<TransformationGoalType>(
    activeGoal.goalType,
  );
  const [targetRateKgPerWeek, setTargetRateKgPerWeek] = useState<number>(
    activeGoal.targetRateKgPerWeek,
  );
  const [targetCalories, setTargetCalories] = useState<string>(
    String(activeGoal.targetCalories),
  );
  const [targetProteinG, setTargetProteinG] = useState<string>(
    String(activeGoal.targetProteinG),
  );
  const [targetCarbsG, setTargetCarbsG] = useState<string>(
    String(activeGoal.targetCarbsG),
  );
  const [targetFatG, setTargetFatG] = useState<string>(
    String(activeGoal.targetFatG),
  );
  const [targetWaterMl, setTargetWaterMl] = useState<string>(
    String(activeGoal.targetWaterMl),
  );
  const [goalError, setGoalError] = useState<string | null>(null);
  const [goalStatus, setGoalStatus] = useState<string | null>(null);

  const bounds = GOAL_RATE_BOUNDS[goalType];
  const milestones = extractMilestones(activeGoal);
  const safetyFloor = getCaloricSafetyFloor(profile?.sex, profile?.age ?? 25);

  async function handleRecalculate() {
    setGoalError(null);
    setGoalStatus(null);
    try {
      await updateGoalsMutation.mutateAsync({
        goalType,
        targetRateKgPerWeek,
        recalculate: true,
      });
      setGoalStatus('Targets recalculated from your current profile.');
    } catch (err) {
      setGoalError(
        err instanceof ApiError ? err.message : 'Unable to recalculate targets.',
      );
    }
  }

  async function handleSaveCustom(e: React.FormEvent) {
    e.preventDefault();
    setGoalError(null);
    setGoalStatus(null);

    const cals = Number(targetCalories);
    if (Number.isFinite(cals) && cals < safetyFloor) {
      setGoalError(
        `Calorie override cannot be below your safety floor (${safetyFloor} kcal).`,
      );
      return;
    }

    const parsed = UpdateGoalsPayloadSchema.safeParse({
      goalType,
      targetRateKgPerWeek,
      recalculate: false,
      targetCalories: Number(targetCalories),
      targetProteinG: Number(targetProteinG),
      targetCarbsG: Number(targetCarbsG),
      targetFatG: Number(targetFatG),
      targetWaterMl: Number(targetWaterMl),
    });

    if (!parsed.success) {
      setGoalError(parsed.error.issues[0]?.message ?? 'Invalid target overrides');
      return;
    }

    try {
      await updateGoalsMutation.mutateAsync(parsed.data);
      setGoalStatus('Custom calorie & macro targets saved.');
    } catch (err) {
      setGoalError(
        err instanceof ApiError ? err.message : 'Unable to save custom targets.',
      );
    }
  }

  return (
    <div className="space-y-4">
      <SpecularCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Active Transformation Goal</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Estimated via {activeGoal.calculationMethod} (±
              {activeGoal.uncertaintyPct}%)
            </p>
          </div>
          <StatusBadge tone="info">
            {formatGoalTypeLabel(activeGoal.goalType)}
          </StatusBadge>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
            <p className="text-xs text-[var(--text-secondary)]">Est. BMR / TDEE</p>
            <p className="tabular-nums mt-1 text-base font-bold">
              {activeGoal.bmrKcal} / {activeGoal.tdeeKcal}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
            <p className="text-xs text-[var(--text-secondary)]">Target Calories</p>
            <p className="tabular-nums mt-1 text-base font-bold text-[var(--accent-primary)]">
              {activeGoal.targetCalories} kcal
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
            <p className="text-xs text-[var(--text-secondary)]">Weekly Rate</p>
            <p className="tabular-nums mt-1 text-base font-bold">
              {formatWeeklyRate(activeGoal.targetRateKgPerWeek, weightUnit)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
            <p className="text-xs text-[var(--text-secondary)]">Water Target</p>
            <p className="tabular-nums mt-1 text-base font-bold">
              {(activeGoal.targetWaterMl / 1000).toFixed(1)} L
            </p>
          </div>
        </div>

        {activeGoal.safetyFloorApplied && (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--status-warning)]/35 bg-[var(--status-warning)]/10 p-3 text-xs text-[var(--status-warning)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Safety floor applied ({safetyFloor} kcal minimum enforced).
            </p>
          </div>
        )}

        {milestones.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-3">
            {milestones.map((m) => (
              <div
                key={m.week}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
              >
                <p className="text-xs text-[var(--text-secondary)]">
                  Week {m.week} · Estimate
                </p>
                <p className="tabular-nums mt-1 text-sm font-bold">
                  {formatWeightValue(m.projectedWeightKg, weightUnit)}
                </p>
              </div>
            ))}
          </div>
        )}
      </SpecularCard>

      <SpecularCard className="space-y-4">
        <h2 className="text-base font-semibold">Recalculate or Override Targets</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="goal-type-select"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Goal Type
            </label>
            <select
              id="goal-type-select"
              value={goalType}
              onChange={(e) => {
                const next = e.target.value as TransformationGoalType;
                setGoalType(next);
                setTargetRateKgPerWeek(GOAL_RATE_BOUNDS[next].defaultRate);
              }}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
            >
              {(Object.keys(GOAL_RATE_BOUNDS) as TransformationGoalType[]).map(
                (type) => (
                  <option key={type} value={type}>
                    {formatGoalTypeLabel(type)}
                  </option>
                ),
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="goal-rate-slider"
                className="font-medium text-[var(--text-secondary)]"
              >
                Target Pace
              </label>
              <span className="tabular-nums font-semibold text-[var(--accent-primary)]">
                {formatWeeklyRate(targetRateKgPerWeek, weightUnit)}
              </span>
            </div>
            <input
              id="goal-rate-slider"
              type="range"
              min={bounds.min}
              max={bounds.max}
              step={bounds.step}
              value={targetRateKgPerWeek}
              onChange={(e) => setTargetRateKgPerWeek(Number(e.target.value))}
              className="min-h-[44px] w-full accent-[var(--accent-primary)]"
            />
          </div>
        </div>

        <ActionButton
          type="button"
          variant="secondary"
          loading={updateGoalsMutation.isPending}
          onClick={handleRecalculate}
        >
          <RefreshCw className="h-4 w-4" />
          Recalculate From Profile
        </ActionButton>

        <form
          onSubmit={handleSaveCustom}
          className="space-y-4 border-t border-[var(--border-subtle)] pt-4"
        >
          <p className="text-xs text-[var(--text-secondary)]">
            Or set manual daily overrides (minimum calorie floor: {safetyFloor} kcal):
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="space-y-1">
              <label
                htmlFor="override-kcal"
                className="block text-xs text-[var(--text-secondary)]"
              >
                Calories
              </label>
              <input
                id="override-kcal"
                type="number"
                min={safetyFloor}
                max={6000}
                value={targetCalories}
                onChange={(e) => setTargetCalories(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="override-protein"
                className="block text-xs text-[var(--text-secondary)]"
              >
                Protein (g)
              </label>
              <input
                id="override-protein"
                type="number"
                min={30}
                max={400}
                value={targetProteinG}
                onChange={(e) => setTargetProteinG(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="override-carbs"
                className="block text-xs text-[var(--text-secondary)]"
              >
                Carbs (g)
              </label>
              <input
                id="override-carbs"
                type="number"
                min={20}
                max={800}
                value={targetCarbsG}
                onChange={(e) => setTargetCarbsG(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="override-fat"
                className="block text-xs text-[var(--text-secondary)]"
              >
                Fat (g)
              </label>
              <input
                id="override-fat"
                type="number"
                min={20}
                max={300}
                value={targetFatG}
                onChange={(e) => setTargetFatG(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label
                htmlFor="override-water"
                className="block text-xs text-[var(--text-secondary)]"
              >
                Water (ml)
              </label>
              <input
                id="override-water"
                type="number"
                min={1500}
                max={6000}
                step={50}
                value={targetWaterMl}
                onChange={(e) => setTargetWaterMl(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </div>
          </div>

          {goalError && (
            <p role="alert" className="text-xs text-[var(--status-danger)]">
              {goalError}
            </p>
          )}
          {goalStatus && (
            <p role="status" className="text-xs font-medium text-[var(--status-success)]">
              {goalStatus}
            </p>
          )}

          <ActionButton type="submit" loading={updateGoalsMutation.isPending}>
            Save Custom Targets
          </ActionButton>
        </form>
      </SpecularCard>
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { authenticated, user, invalidateSession } = useSession();
  const profileQuery = useUserProfile(authenticated);
  const goalsQuery = useUserGoals(authenticated);
  const updateProfileMutation = useUpdateProfileMutation();

  const {
    theme,
    setTheme,
    weightUnit,
    setWeightUnit,
    lengthUnit,
    setLengthUnit,
  } = useAppStore();
  const { canInstall, isStandalone, promptInstall } = usePwaInstall();

  const [activeTab, setActiveTab] = useState<SettingsTab>('preferences');
  const [loggingOut, setLoggingOut] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await nutriApi.logout();
      await invalidateSession();
      router.push('/login');
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleThemeChange(nextTheme: ThemeMode) {
    setTheme(nextTheme);
    if (!authenticated) return;
    setSyncError(null);
    setSyncMessage(null);
    try {
      await updateProfileMutation.mutateAsync({
        themePreference: nextTheme === 'light' ? 'LIGHT' : 'DARK',
      });
      setSyncMessage('Theme preference synced to account.');
    } catch (err) {
      setSyncError(
        err instanceof ApiError ? err.message : 'Unable to sync theme preference.',
      );
    }
  }

  async function handleWeightUnitChange(nextUnit: WeightUnit) {
    setWeightUnit(nextUnit);
    if (!authenticated) return;
    setSyncError(null);
    setSyncMessage(null);
    try {
      await updateProfileMutation.mutateAsync({
        weightUnit: nextUnit === 'lb' ? 'LB' : 'KG',
      });
      setSyncMessage('Weight unit preference synced to account.');
    } catch (err) {
      setSyncError(
        err instanceof ApiError ? err.message : 'Unable to sync weight unit.',
      );
    }
  }

  async function handleLengthUnitChange(nextUnit: LengthUnit) {
    setLengthUnit(nextUnit);
    if (!authenticated) return;
    setSyncError(null);
    setSyncMessage(null);
    try {
      await updateProfileMutation.mutateAsync({
        lengthUnit: nextUnit === 'in' ? 'IN' : 'CM',
      });
      setSyncMessage('Measurement unit preference synced to account.');
    } catch (err) {
      setSyncError(
        err instanceof ApiError ? err.message : 'Unable to sync length unit.',
      );
    }
  }

  async function handleCoachToneChange(tone: AiCoachTone) {
    if (!authenticated) return;
    setSyncError(null);
    setSyncMessage(null);
    try {
      await updateProfileMutation.mutateAsync({ aiCoachTone: tone });
      setSyncMessage('AI Coach tone updated.');
    } catch (err) {
      setSyncError(
        err instanceof ApiError ? err.message : 'Unable to sync AI Coach tone.',
      );
    }
  }

  const profile = profileQuery.data?.profile ?? null;
  const activeGoal =
    goalsQuery.data?.activeGoal ?? profileQuery.data?.activeGoal ?? null;
  const currentTone = profile?.aiCoachTone ?? 'SUPPORTIVE';

  return (
    <div className="space-y-5 min-w-0">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings &amp; Profile</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Manage your biometrics, transformation goals, server-synced units, and account.
        </p>
      </div>

      {/* Accessible Responsive Tabs */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="grid grid-cols-2 gap-2 sm:grid-cols-5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'preferences'}
          onClick={() => setActiveTab('preferences')}
          className={cn(
            'flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors',
            activeTab === 'preferences'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
          )}
        >
          <Sliders className="h-4 w-4 shrink-0" />
          <span className="truncate">General</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'notifications'}
          onClick={() => setActiveTab('notifications')}
          className={cn(
            'flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors',
            activeTab === 'notifications'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
          )}
        >
          <Bell className="h-4 w-4 shrink-0" />
          <span className="truncate">Reminders</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'wearables'}
          onClick={() => setActiveTab('wearables')}
          className={cn(
            'flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors',
            activeTab === 'wearables'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
          )}
        >
          <Activity className="h-4 w-4 shrink-0" />
          <span className="truncate">Wearables</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'profile'}
          onClick={() => setActiveTab('profile')}
          className={cn(
            'flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors',
            activeTab === 'profile'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
          )}
        >
          <User className="h-4 w-4 shrink-0" />
          <span className="truncate">Profile</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'goals'}
          onClick={() => setActiveTab('goals')}
          className={cn(
            'flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors',
            activeTab === 'goals'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
          )}
        >
          <Target className="h-4 w-4 shrink-0" />
          <span className="truncate">Goals</span>
        </button>
      </div>

      {activeTab === 'preferences' && (
        <div className="space-y-4">
          <SpecularCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-primary)]">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold">
                    {authenticated && user ? user.name : 'Guest Mode'}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {authenticated && user
                      ? user.email
                      : 'Sign in to sync with NutriAI backend'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {authenticated && user && (
                  <>
                    <StatusBadge tone="neutral">{user.role}</StatusBadge>
                    <StatusBadge tone={user.planTier === 'PRO' ? 'info' : 'neutral'}>
                      {user.planTier}
                    </StatusBadge>
                  </>
                )}
                <StatusBadge tone={authenticated ? 'success' : 'neutral'}>
                  {authenticated ? 'Authenticated' : 'Signed Out'}
                </StatusBadge>
              </div>
            </div>

            {authenticated ? (
              <ActionButton
                variant="danger"
                onClick={handleLogout}
                loading={loggingOut}
                className="w-full sm:w-auto"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </ActionButton>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Link href="/login">
                  <ActionButton>Sign In</ActionButton>
                </Link>
                <Link href="/register">
                  <ActionButton variant="secondary">Create Account</ActionButton>
                </Link>
              </div>
            )}
          </SpecularCard>

          <SpecularCard className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Appearance, Units &amp; AI Tone</h2>
              {authenticated && (
                <StatusBadge tone="info">Server Synced</StatusBadge>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <p className="text-sm font-medium">Theme</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Dark luxury default with optional light theme
                </p>
              </div>
              <div className="flex gap-2">
                <ActionButton
                  variant={theme === 'dark' ? 'primary' : 'secondary'}
                  onClick={() => handleThemeChange('dark')}
                >
                  <Moon className="h-4 w-4" />
                  Dark
                </ActionButton>
                <ActionButton
                  variant={theme === 'light' ? 'primary' : 'secondary'}
                  onClick={() => handleThemeChange('light')}
                >
                  <Sun className="h-4 w-4" />
                  Light
                </ActionButton>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <p className="text-sm font-medium">Weight Unit</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Used across body analytics, dashboard goals, and workouts
                </p>
              </div>
              <div className="flex gap-2">
                <ActionButton
                  variant={weightUnit === 'kg' ? 'primary' : 'secondary'}
                  onClick={() => handleWeightUnitChange('kg')}
                >
                  kg
                </ActionButton>
                <ActionButton
                  variant={weightUnit === 'lb' ? 'primary' : 'secondary'}
                  onClick={() => handleWeightUnitChange('lb')}
                >
                  lb
                </ActionButton>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <p className="text-sm font-medium">Measurement Unit</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Used for height and tape body measurements
                </p>
              </div>
              <div className="flex gap-2">
                <ActionButton
                  variant={lengthUnit === 'cm' ? 'primary' : 'secondary'}
                  onClick={() => handleLengthUnitChange('cm')}
                >
                  cm
                </ActionButton>
                <ActionButton
                  variant={lengthUnit === 'in' ? 'primary' : 'secondary'}
                  onClick={() => handleLengthUnitChange('in')}
                >
                  in
                </ActionButton>
              </div>
            </div>

            {authenticated && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">AI Coach Tone</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Controls communication style for coaching feedback
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(['SUPPORTIVE', 'DIRECT', 'ANALYTICAL'] as AiCoachTone[]).map(
                    (tone) => (
                      <ActionButton
                        key={tone}
                        variant={currentTone === tone ? 'primary' : 'secondary'}
                        onClick={() => handleCoachToneChange(tone)}
                      >
                        {formatEnumLabel(tone)}
                      </ActionButton>
                    ),
                  )}
                </div>
              </div>
            )}

            {syncMessage && (
              <p role="status" className="text-xs font-medium text-[var(--status-success)]">
                {syncMessage}
              </p>
            )}
            {syncError && (
              <p role="alert" className="text-xs text-[var(--status-danger)]">
                {syncError}
              </p>
            )}
          </SpecularCard>

          <SpecularCard className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[var(--accent-primary)]" />
                <h2 className="text-base font-semibold">PWA Installation Status</h2>
              </div>
              <StatusBadge tone={isStandalone ? 'success' : 'info'}>
                {isStandalone ? 'Installed (Standalone)' : 'Browser Mode'}
              </StatusBadge>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              On mobile Chrome or Safari, add NutriAI OS to your Home Screen for a full-screen standalone app experience with offline shell caching.
            </p>
            {canInstall && (
              <ActionButton onClick={promptInstall}>
                <Download className="h-4 w-4" />
                Install NutriAI OS
              </ActionButton>
            )}
          </SpecularCard>

          <AccountPrivacyPanel
            authenticated={authenticated}
            userRole={user?.role}
            hasPassword={profileQuery.data?.user.hasPassword ?? user?.hasPassword}
          />
        </div>
      )}

      {activeTab === 'notifications' && (
        authenticated ? (
          <NotificationPreferencesPanel enabled={authenticated} />
        ) : (
          <HonestEmptyState
            icon={<Bell className="h-5 w-5" />}
            title="Sign in to configure Reminders & Web Push"
            description="Manage hydration, meal, and workout reminder schedules and device push subscriptions."
            action={
              <Link href="/login">
                <ActionButton>Sign In</ActionButton>
              </Link>
            }
          />
        )
      )}

      {activeTab === 'wearables' && (
        authenticated ? (
          <WearableSyncPanel enabled={authenticated} />
        ) : (
          <HonestEmptyState
            icon={<Activity className="h-5 w-5" />}
            title="Sign in to manage Wearable Connectors"
            description="Connect Garmin, Fitbit, Strava, Apple Health, or Health Connect exports with automatic deduplication."
            action={
              <Link href="/login">
                <ActionButton>Sign In</ActionButton>
              </Link>
            }
          />
        )
      )}

      {activeTab === 'profile' && (
        <>
          {!authenticated ? (
            <HonestEmptyState
              icon={<User className="h-5 w-5" />}
              title="Sign in to edit your Body Profile"
              description="Your personal biometrics and dietary preferences sync securely with PostgreSQL."
              action={
                <Link href="/login">
                  <ActionButton>Sign In</ActionButton>
                </Link>
              }
            />
          ) : profileQuery.isLoading ? (
            <CardSkeleton lines={5} />
          ) : profileQuery.isError ? (
            <ErrorBanner
              message={profileQuery.error.message}
              onRetry={() => profileQuery.refetch()}
            />
          ) : !profile?.onboardingCompletedAt ? (
            <HonestEmptyState
              icon={<Target className="h-5 w-5" />}
              title="Complete your Body Assessment first"
              description="Run through the quick 5-step onboarding wizard to establish your baseline profile and metabolic targets."
              action={
                <Link href="/onboarding">
                  <ActionButton>Start Body Assessment</ActionButton>
                </Link>
              }
            />
          ) : (
            <ProfileEditorForm
              key={`${profile.updatedAt ?? 'profile'}-${weightUnit}-${lengthUnit}`}
              initialName={profileQuery.data?.user.name ?? user?.name ?? ''}
              initialProfile={profile}
              weightUnit={weightUnit}
              lengthUnit={lengthUnit}
            />
          )}
        </>
      )}

      {activeTab === 'goals' && (
        <>
          {!authenticated ? (
            <HonestEmptyState
              icon={<Target className="h-5 w-5" />}
              title="Sign in to manage Transformation Goals"
              description="View your BMR/TDEE estimates, caloric safety floors, and macro targets."
              action={
                <Link href="/login">
                  <ActionButton>Sign In</ActionButton>
                </Link>
              }
            />
          ) : goalsQuery.isLoading || profileQuery.isLoading ? (
            <CardSkeleton lines={4} />
          ) : goalsQuery.isError ? (
            <ErrorBanner
              message={goalsQuery.error.message}
              onRetry={() => goalsQuery.refetch()}
            />
          ) : !activeGoal ? (
            <HonestEmptyState
              icon={<Target className="h-5 w-5" />}
              title="No active Transformation Goal yet"
              description="Complete onboarding to calculate your initial calorie, macro, and milestone targets."
              action={
                <Link href="/onboarding">
                  <ActionButton>Complete Body Assessment</ActionButton>
                </Link>
              }
            />
          ) : (
            <GoalTargetsForm
              key={activeGoal.id ?? String(activeGoal.targetCalories)}
              activeGoal={activeGoal}
              profile={profile}
              weightUnit={weightUnit}
            />
          )}
        </>
      )}
    </div>
  );
}
