'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Ruler,
  Scale,
  ShieldCheck,
  Sparkles,
  Target,
  Utensils,
} from 'lucide-react';
import {
  ALLERGY_OPTIONS,
  AVAILABLE_EQUIPMENT_OPTIONS,
  DIETARY_PREFERENCE_OPTIONS,
  GOAL_RATE_BOUNDS,
  HHMM_TIME_REGEX,
  OnboardingPayloadSchema,
  REGIONAL_CUISINE_OPTIONS,
  type ActivityLevel,
  type BiologicalSex,
  type BodyFatEstimationMethod,
  type ExperienceLevel,
  type OnboardingPayload,
  type OnboardingResponse,
  type TrainingEnvironment,
  type TransformationGoalType,
} from '@/lib/contracts/api';
import {
  calculateMetabolicPreview,
  calculateNavyBodyFatPct,
  convertLengthForDisplay,
  convertLengthToCanonicalCm,
  convertWeightForDisplay,
  convertWeightToCanonicalKg,
  DEFAULT_BODY_FAT_UNCERTAINTY,
  extractMilestones,
  formatGoalTypeLabel,
  formatLengthValue,
  formatWeeklyRate,
  formatWeightValue,
  KG_TO_LB,
} from '@/lib/metabolic';
import { useSession } from '@/hooks/use-session';
import {
  useCompleteOnboardingMutation,
  useUserProfile,
} from '@/hooks/use-user-profile';
import { ApiError } from '@/lib/api/client';
import { useAppStore } from '@/stores/app-store';
import { useOnboardingDraftStore } from '@/stores/onboarding-draft-store';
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

const STEP_LABELS = [
  'Basics & Units',
  'Body & Tape',
  'Training',
  'Diet & Sleep',
  'Goal & Review',
] as const;

const ACTIVITY_LABELS: Record<
  ActivityLevel,
  { title: string; detail: string }
> = {
  SEDENTARY: {
    title: 'Sedentary',
    detail: 'Desk job, little or no structured exercise (×1.2)',
  },
  LIGHTLY_ACTIVE: {
    title: 'Lightly Active',
    detail: 'Light exercise or walking 1–3 days/week (×1.375)',
  },
  MODERATELY_ACTIVE: {
    title: 'Moderately Active',
    detail: 'Moderate training 3–5 days/week (×1.55)',
  },
  VERY_ACTIVE: {
    title: 'Very Active',
    detail: 'Hard training 6–7 days/week (×1.725)',
  },
  EXTRA_ACTIVE: {
    title: 'Extra Active',
    detail: 'Physical job + intense daily training (×1.9)',
  },
};

function formatEnumLabel(value: string): string {
  return value
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
}

export default function OnboardingPage() {
  const { authenticated, isLoading: sessionLoading } = useSession();
  useUserProfile(authenticated);

  const weightUnit = useAppStore((s) => s.weightUnit);
  const lengthUnit = useAppStore((s) => s.lengthUnit);
  const theme = useAppStore((s) => s.theme);
  const setWeightUnit = useAppStore((s) => s.setWeightUnit);
  const setLengthUnit = useAppStore((s) => s.setLengthUnit);

  const step = useOnboardingDraftStore((s) => s.step);
  const idempotencyKey = useOnboardingDraftStore((s) => s.idempotencyKey);
  const draft = useOnboardingDraftStore((s) => s.draft);
  const setStep = useOnboardingDraftStore((s) => s.setStep);
  const updateDraft = useOnboardingDraftStore((s) => s.updateDraft);

  const completeMutation = useCompleteOnboardingMutation();

  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [customAllergy, setCustomAllergy] = useState('');
  const [completedResult, setCompletedResult] =
    useState<OnboardingResponse | null>(null);

  const navyComputedBodyFat = useMemo(() => {
    if (
      draft.estimationMethod !== 'NAVY_TAPE' ||
      !draft.heightCm ||
      !draft.waistCm ||
      !draft.neckCm
    ) {
      return null;
    }
    return calculateNavyBodyFatPct({
      sex: draft.sex,
      heightCm: draft.heightCm,
      waistCm: draft.waistCm,
      neckCm: draft.neckCm,
      hipsCm: draft.hipsCm,
    });
  }, [
    draft.estimationMethod,
    draft.heightCm,
    draft.waistCm,
    draft.neckCm,
    draft.hipsCm,
    draft.sex,
  ]);

  const preview = useMemo(() => {
    if (
      draft.age === null ||
      draft.heightCm === null ||
      draft.currentWeightKg === null
    ) {
      return null;
    }
    return calculateMetabolicPreview({
      age: draft.age,
      sex: draft.sex,
      heightCm: draft.heightCm,
      currentWeightKg: draft.currentWeightKg,
      activityLevel: draft.activityLevel,
      goalType: draft.goalType,
      targetRateKgPerWeek: draft.targetRateKgPerWeek,
    });
  }, [
    draft.age,
    draft.sex,
    draft.heightCm,
    draft.currentWeightKg,
    draft.activityLevel,
    draft.goalType,
    draft.targetRateKgPerWeek,
  ]);

  if (sessionLoading) {
    return (
      <div className="space-y-4">
        <CardSkeleton lines={3} />
        <CardSkeleton lines={4} />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <HonestEmptyState
        icon={<Target className="h-5 w-5" />}
        title="Sign in to complete your Body Assessment"
        description="Your profile, body measurements, and personalized calorie/macro targets are stored securely in your account."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/login">
              <ActionButton>Sign In</ActionButton>
            </Link>
            <Link href="/register">
              <ActionButton variant="secondary">Create Account</ActionButton>
            </Link>
          </div>
        }
      />
    );
  }

  if (completedResult) {
    const goal = completedResult.activeGoal;
    const milestones = extractMilestones(goal);
    const bfMeasurement = completedResult.measurement;
    return (
      <div className="space-y-5">
        <SpecularCard className="space-y-4 border-[var(--accent-primary)]/40">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <StatusBadge tone="success">Assessment Saved</StatusBadge>
              <h1 className="mt-1 text-xl font-bold tracking-tight">
                Your Transformation Baseline Is Ready
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Daily Calories</p>
              <p className="tabular-nums mt-1 text-xl font-bold">
                {goal.targetCalories} kcal
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Initial Estimate</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Protein</p>
              <p className="tabular-nums mt-1 text-xl font-bold">
                {goal.targetProteinG} g
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Carbs</p>
              <p className="tabular-nums mt-1 text-xl font-bold">
                {goal.targetCarbsG} g
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Fat &amp; Water</p>
              <p className="tabular-nums mt-1 text-base font-bold">
                {goal.targetFatG}g · {(goal.targetWaterMl / 1000).toFixed(1)}L
              </p>
            </div>
          </div>

          {goal.safetyFloorApplied && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--status-warning)]/35 bg-[var(--status-warning)]/10 p-3 text-xs text-[var(--status-warning)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Calorie safety floor applied: your target was moderated to a safe minimum daily intake rather than applying an unsafe aggressive deficit.
              </p>
            </div>
          )}

          {bfMeasurement?.estimatedBodyFatPct != null &&
            bfMeasurement.estimationMethod && (
              <p className="text-xs text-[var(--text-secondary)]">
                Estimated body fat (&plusmn;
                {(
                  bfMeasurement.uncertaintyPct ??
                  DEFAULT_BODY_FAT_UNCERTAINTY[bfMeasurement.estimationMethod]
                ).toFixed(1)}
                % via {bfMeasurement.estimationMethod}) &mdash; not a clinical DEXA
                measurement.
              </p>
            )}

          {milestones.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Projected Milestones (Estimates)
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {milestones.map((m) => (
                  <div
                    key={m.week}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                  >
                    <p className="text-xs text-[var(--text-secondary)]">
                      Week {m.week} Target
                    </p>
                    <p className="tabular-nums mt-0.5 text-base font-bold">
                      {formatWeightValue(m.projectedWeightKg, weightUnit)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/">
              <ActionButton>Go to Dashboard</ActionButton>
            </Link>
            <Link href="/settings">
              <ActionButton variant="secondary">Review in Settings</ActionButton>
            </Link>
          </div>
        </SpecularCard>
      </div>
    );
  }

  function validateStep(currentStep: number): boolean {
    const errors: Record<string, string> = {};

    if (currentStep === 1) {
      if (
        draft.age === null ||
        !Number.isInteger(draft.age) ||
        draft.age < 13 ||
        draft.age > 100
      ) {
        errors.age = 'Enter a whole age between 13 and 100.';
      }
    }

    if (currentStep === 2) {
      if (
        draft.heightCm === null ||
        !Number.isFinite(draft.heightCm) ||
        draft.heightCm < 100 ||
        draft.heightCm > 250
      ) {
        errors.heightCm =
          lengthUnit === 'in'
            ? 'Height must be between 39.4 and 98.4 in.'
            : 'Height must be between 100 and 250 cm.';
      }
      if (
        draft.currentWeightKg === null ||
        !Number.isFinite(draft.currentWeightKg) ||
        draft.currentWeightKg < 30 ||
        draft.currentWeightKg > 300
      ) {
        errors.currentWeightKg =
          weightUnit === 'lb'
            ? 'Current weight must be between 66.1 and 661.4 lb.'
            : 'Current weight must be between 30 and 300 kg.';
      }
      if (
        draft.targetWeightKg === null ||
        !Number.isFinite(draft.targetWeightKg) ||
        draft.targetWeightKg < 30 ||
        draft.targetWeightKg > 300
      ) {
        errors.targetWeightKg =
          weightUnit === 'lb'
            ? 'Target weight must be between 66.1 and 661.4 lb.'
            : 'Target weight must be between 30 and 300 kg.';
      }

      if (draft.showOptionalMeasurements && draft.estimationMethod) {
        if (
          draft.estimationMethod === 'NAVY_TAPE' &&
          draft.estimatedBodyFatPct === null
        ) {
          if (draft.waistCm === null || draft.waistCm < 40 || draft.waistCm > 200) {
            errors.waistCm = 'Waist measurement is required for Navy Tape estimation.';
          }
          if (draft.neckCm === null || draft.neckCm < 25 || draft.neckCm > 70) {
            errors.neckCm = 'Neck measurement is required for Navy Tape estimation.';
          }
          if (
            draft.sex === 'FEMALE' &&
            (draft.hipsCm === null || draft.hipsCm < 50 || draft.hipsCm > 200)
          ) {
            errors.hipsCm = 'Hip measurement is required for female Navy Tape estimation.';
          }
        } else if (
          draft.estimationMethod !== 'NAVY_TAPE' &&
          (draft.estimatedBodyFatPct === null ||
            draft.estimatedBodyFatPct < 3 ||
            draft.estimatedBodyFatPct > 65)
        ) {
          errors.estimatedBodyFatPct = 'Enter an estimated body-fat % between 3 and 65.';
        }
      }
    }

    if (currentStep === 4) {
      if (
        !Number.isFinite(draft.sleepTargetHours) ||
        draft.sleepTargetHours < 4 ||
        draft.sleepTargetHours > 12
      ) {
        errors.sleepTargetHours = 'Sleep target must be between 4.0 and 12.0 hours.';
      }
      if (!HHMM_TIME_REGEX.test(draft.wakeTime)) {
        errors.wakeTime = 'Use 24-hour HH:mm format (e.g. 07:00).';
      }
      if (!HHMM_TIME_REGEX.test(draft.bedTime)) {
        errors.bedTime = 'Use 24-hour HH:mm format (e.g. 23:00).';
      }
    }

    setStepErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function handleNext() {
    if (!validateStep(step)) {
      return;
    }
    setStep(step + 1);
  }

  function handleBack() {
    setStepErrors({});
    setStep(step - 1);
  }

  function handleToggleArrayItem(
    field: 'availableEquipment' | 'dietaryPreferences' | 'allergies',
    value: string,
  ) {
    const current = draft[field];
    if (current.includes(value)) {
      updateDraft({ [field]: current.filter((item) => item !== value) });
      return;
    }
    if (field === 'dietaryPreferences') {
      if (value === 'NO_RESTRICTION') {
        updateDraft({ dietaryPreferences: ['NO_RESTRICTION'] });
        return;
      }
      updateDraft({
        dietaryPreferences: [
          ...current.filter((item) => item !== 'NO_RESTRICTION'),
          value,
        ],
      });
      return;
    }
    updateDraft({ [field]: [...current, value] });
  }

  function handleAddCustomAllergy() {
    const sanitized = customAllergy.trim().slice(0, 40);
    if (!sanitized || draft.allergies.length >= 20) return;
    if (!draft.allergies.includes(sanitized)) {
      updateDraft({ allergies: [...draft.allergies, sanitized] });
    }
    setCustomAllergy('');
  }

  function handleSkipOptionalMeasurements() {
    setStepErrors({});
    updateDraft({
      showOptionalMeasurements: false,
      waistCm: null,
      chestCm: null,
      shouldersCm: null,
      armsCm: null,
      thighsCm: null,
      hipsCm: null,
      neckCm: null,
      estimationMethod: null,
      estimatedBodyFatPct: null,
      uncertaintyPct: null,
    });
    if (validateStep(2)) {
      setStep(3);
    }
  }

  function buildSubmissionPayload(): OnboardingPayload | null {
    const includeOptional = draft.showOptionalMeasurements;
    const effectiveMethod = includeOptional ? draft.estimationMethod : null;
    const rawPayload = {
      age: draft.age ?? 28,
      sex: draft.sex,
      heightCm: draft.heightCm ?? 175,
      currentWeightKg: draft.currentWeightKg ?? 75,
      targetWeightKg: draft.targetWeightKg ?? 70,
      activityLevel: draft.activityLevel,
      experienceLevel: draft.experienceLevel,
      trainingEnvironment: draft.trainingEnvironment,
      availableEquipment: draft.availableEquipment,
      dietaryPreferences: draft.dietaryPreferences,
      allergies: draft.allergies,
      regionalCuisine: draft.regionalCuisine || null,
      sleepTargetHours: draft.sleepTargetHours,
      wakeTime: draft.wakeTime,
      bedTime: draft.bedTime,
      weightUnit: weightUnit === 'lb' ? 'LB' : 'KG',
      lengthUnit: lengthUnit === 'in' ? 'IN' : 'CM',
      themePreference: theme === 'light' ? 'LIGHT' : 'DARK',
      goalType: draft.goalType,
      targetRateKgPerWeek: draft.targetRateKgPerWeek,
      waistCm: includeOptional ? draft.waistCm : null,
      chestCm: includeOptional ? draft.chestCm : null,
      shouldersCm: includeOptional ? draft.shouldersCm : null,
      armsCm: includeOptional ? draft.armsCm : null,
      thighsCm: includeOptional ? draft.thighsCm : null,
      hipsCm: includeOptional ? draft.hipsCm : null,
      neckCm: includeOptional ? draft.neckCm : null,
      estimationMethod: effectiveMethod,
      estimatedBodyFatPct:
        includeOptional && effectiveMethod
          ? effectiveMethod === 'NAVY_TAPE'
            ? (draft.estimatedBodyFatPct ?? navyComputedBodyFat)
            : draft.estimatedBodyFatPct
          : null,
      uncertaintyPct:
        includeOptional && effectiveMethod
          ? (draft.uncertaintyPct ?? DEFAULT_BODY_FAT_UNCERTAINTY[effectiveMethod])
          : null,
    };

    const parsed = OnboardingPayloadSchema.safeParse(rawPayload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setStepErrors(nextErrors);
      return null;
    }
    return parsed.data;
  }

  async function handleSubmit() {
    setStepErrors({});
    const payload = buildSubmissionPayload();
    if (!payload) return;

    try {
      const result = await completeMutation.mutateAsync({
        payload,
        idempotencyKey,
      });
      setCompletedResult(result);
    } catch {
      // Handled via completeMutation.isError
    }
  }

  const rateBounds = GOAL_RATE_BOUNDS[draft.goalType];
  const activeMethod = draft.showOptionalMeasurements ? draft.estimationMethod : null;
  const activeEstimatedBf =
    activeMethod === 'NAVY_TAPE'
      ? (draft.estimatedBodyFatPct ?? navyComputedBodyFat)
      : draft.estimatedBodyFatPct;

  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Step {step} of 5 · Body Assessment
          </p>
          <h1 className="text-2xl font-bold tracking-tight">
            {STEP_LABELS[step - 1]}
          </h1>
        </div>
        <StatusBadge tone="info">Draft Saved in Session</StatusBadge>
      </div>

      {/* Responsive 5-Step Progress Rail */}
      <nav aria-label="Onboarding steps" className="grid grid-cols-5 gap-1.5">
        {STEP_LABELS.map((label, index) => {
          const stepNumber = index + 1;
          const isActive = step === stepNumber;
          const isDone = step > stepNumber;
          return (
            <button
              key={label}
              type="button"
              onClick={() => {
                if (stepNumber < step) {
                  setStepErrors({});
                  setStep(stepNumber);
                }
              }}
              disabled={stepNumber > step}
              aria-current={isActive ? 'step' : undefined}
              className={cn(
                'flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-1.5 py-1.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]',
                isActive
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                  : isDone
                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[var(--text-muted)] opacity-70',
              )}
            >
              <span className="tabular-nums text-xs font-bold">{stepNumber}</span>
              <span className="hidden truncate text-[10px] font-medium sm:block">
                {label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Step 1: Basics & Units */}
      {step === 1 && (
        <SpecularCard className="space-y-5">
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Preferred Display Units</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Weight Unit
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <ActionButton
                    type="button"
                    variant={weightUnit === 'kg' ? 'primary' : 'secondary'}
                    onClick={() => setWeightUnit('kg')}
                  >
                    kg
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant={weightUnit === 'lb' ? 'primary' : 'secondary'}
                    onClick={() => setWeightUnit('lb')}
                  >
                    lb
                  </ActionButton>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Height &amp; Tape Unit
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <ActionButton
                    type="button"
                    variant={lengthUnit === 'cm' ? 'primary' : 'secondary'}
                    onClick={() => setLengthUnit('cm')}
                  >
                    cm
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant={lengthUnit === 'in' ? 'primary' : 'secondary'}
                    onClick={() => setLengthUnit('in')}
                  >
                    in
                  </ActionButton>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="onboarding-age"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Age (years) <span className="text-[var(--status-danger)]">*</span>
              </label>
              <input
                id="onboarding-age"
                type="number"
                inputMode="numeric"
                min={13}
                max={100}
                step={1}
                value={draft.age ?? ''}
                aria-invalid={Boolean(stepErrors.age)}
                aria-describedby={stepErrors.age ? 'onboarding-age-error' : undefined}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  updateDraft({ age: val === '' ? null : Math.trunc(Number(val)) });
                }}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              {stepErrors.age && (
                <p
                  id="onboarding-age-error"
                  role="alert"
                  className="text-xs text-[var(--status-danger)]"
                >
                  {stepErrors.age}
                </p>
              )}
              {draft.age !== null && draft.age >= 13 && draft.age < 18 && (
                <p className="text-xs text-[var(--status-warning)]">
                  Under 18 advisory: a conservative calorie safety floor will be applied automatically.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="onboarding-sex"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Biological Sex (Optional, for BMR equation)
              </label>
              <select
                id="onboarding-sex"
                value={draft.sex ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  updateDraft({
                    sex: v === '' ? null : (v as BiologicalSex),
                  });
                }}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="">Skip / Prefer not to specify (Neutral Midpoint)</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
                <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Daily Activity Level
            </p>
            <div className="grid gap-2">
              {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((level) => {
                const selected = draft.activityLevel === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => updateDraft({ activityLevel: level })}
                    aria-pressed={selected}
                    className={cn(
                      'flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]',
                      selected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        {ACTIVITY_LABELS[level].title}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {ACTIVITY_LABELS[level].detail}
                      </p>
                    </div>
                    {selected && (
                      <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Training Experience
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as ExperienceLevel[]).map(
                (exp) => (
                  <ActionButton
                    key={exp}
                    type="button"
                    variant={draft.experienceLevel === exp ? 'primary' : 'secondary'}
                    onClick={() => updateDraft({ experienceLevel: exp })}
                  >
                    {formatEnumLabel(exp)}
                  </ActionButton>
                ),
              )}
            </div>
          </div>
        </SpecularCard>
      )}

      {/* Step 2: Body & Optional Measurements */}
      {step === 2 && (
        <SpecularCard className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="h-5 w-5 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold">Measured Body Inputs</h2>
            </div>
            <StatusBadge tone="neutral">
              Stored canonically · Shown in {weightUnit} / {lengthUnit}
            </StatusBadge>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <UnitNumberInput
              id="onboarding-height"
              label="Height"
              required
              canonicalValue={draft.heightCm}
              unitLabel={lengthUnit}
              toDisplay={(cm) => convertLengthForDisplay(cm, lengthUnit)}
              toCanonical={(val) => convertLengthToCanonicalCm(val, lengthUnit)}
              onChangeCanonical={(next) => updateDraft({ heightCm: next })}
              minDisplay={lengthUnit === 'in' ? 39 : 100}
              maxDisplay={lengthUnit === 'in' ? 99 : 250}
              error={stepErrors.heightCm}
            />
            <UnitNumberInput
              id="onboarding-current-weight"
              label="Current Weight"
              required
              canonicalValue={draft.currentWeightKg}
              unitLabel={weightUnit}
              toDisplay={(kg) => convertWeightForDisplay(kg, weightUnit)}
              toCanonical={(val) => convertWeightToCanonicalKg(val, weightUnit)}
              onChangeCanonical={(next) => updateDraft({ currentWeightKg: next })}
              minDisplay={weightUnit === 'lb' ? 66 : 30}
              maxDisplay={weightUnit === 'lb' ? 662 : 300}
              error={stepErrors.currentWeightKg}
            />
            <UnitNumberInput
              id="onboarding-target-weight"
              label="Target Weight"
              required
              canonicalValue={draft.targetWeightKg}
              unitLabel={weightUnit}
              toDisplay={(kg) => convertWeightForDisplay(kg, weightUnit)}
              toCanonical={(val) => convertWeightToCanonicalKg(val, weightUnit)}
              onChangeCanonical={(next) => updateDraft({ targetWeightKg: next })}
              minDisplay={weightUnit === 'lb' ? 66 : 30}
              maxDisplay={weightUnit === 'lb' ? 662 : 300}
              error={stepErrors.targetWeightKg}
            />
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ruler className="h-4 w-4 text-[var(--accent-primary)]" />
                <div>
                  <h3 className="text-sm font-semibold">
                    Optional Tape Measurements &amp; Body Fat
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Completely optional — you can skip this step at any time.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <ActionButton
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    updateDraft({
                      showOptionalMeasurements: !draft.showOptionalMeasurements,
                    })
                  }
                >
                  {draft.showOptionalMeasurements ? 'Hide Optional' : 'Add Measurements'}
                </ActionButton>
                <ActionButton
                  type="button"
                  variant="ghost"
                  onClick={handleSkipOptionalMeasurements}
                >
                  Skip Optional
                </ActionButton>
              </div>
            </div>

            {draft.showOptionalMeasurements && (
              <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="onboarding-bf-method"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Body-Fat Estimation Method (Optional)
                  </label>
                  <select
                    id="onboarding-bf-method"
                    value={draft.estimationMethod ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateDraft({
                        estimationMethod:
                          val === '' ? null : (val as BodyFatEstimationMethod),
                        uncertaintyPct:
                          val === ''
                            ? null
                            : DEFAULT_BODY_FAT_UNCERTAINTY[
                                val as BodyFatEstimationMethod
                              ],
                      });
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
                  >
                    <option value="">None (Measurements only or skip)</option>
                    <option value="NAVY_TAPE">US Navy Tape Formula (±3.5%)</option>
                    <option value="BIA">Smart Scale / BIA (±4.0%)</option>
                    <option value="CALIPER">Skinfold Caliper (±3.0%)</option>
                    <option value="USER_ENTERED">User Entered (±5.0%)</option>
                  </select>
                </div>

                {draft.estimationMethod && draft.estimationMethod !== 'NAVY_TAPE' && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onboarding-bf-pct"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Estimated Body Fat (%)
                      </label>
                      <input
                        id="onboarding-bf-pct"
                        type="number"
                        inputMode="decimal"
                        min={3}
                        max={65}
                        step="0.1"
                        value={draft.estimatedBodyFatPct ?? ''}
                        aria-invalid={Boolean(stepErrors.estimatedBodyFatPct)}
                        onChange={(e) => {
                          const v = e.target.value.trim();
                          updateDraft({
                            estimatedBodyFatPct: v === '' ? null : Number(v),
                          });
                        }}
                        className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
                      />
                      {stepErrors.estimatedBodyFatPct && (
                        <p role="alert" className="text-xs text-[var(--status-danger)]">
                          {stepErrors.estimatedBodyFatPct}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <UnitNumberInput
                    id="onboarding-waist"
                    label="Waist"
                    nullable
                    canonicalValue={draft.waistCm}
                    unitLabel={lengthUnit}
                    toDisplay={(cm) => convertLengthForDisplay(cm, lengthUnit)}
                    toCanonical={(val) => convertLengthToCanonicalCm(val, lengthUnit)}
                    onChangeCanonical={(next) => updateDraft({ waistCm: next })}
                    error={stepErrors.waistCm}
                  />
                  <UnitNumberInput
                    id="onboarding-neck"
                    label="Neck"
                    nullable
                    canonicalValue={draft.neckCm}
                    unitLabel={lengthUnit}
                    toDisplay={(cm) => convertLengthForDisplay(cm, lengthUnit)}
                    toCanonical={(val) => convertLengthToCanonicalCm(val, lengthUnit)}
                    onChangeCanonical={(next) => updateDraft({ neckCm: next })}
                    error={stepErrors.neckCm}
                  />
                  <UnitNumberInput
                    id="onboarding-hips"
                    label="Hips"
                    nullable
                    canonicalValue={draft.hipsCm}
                    unitLabel={lengthUnit}
                    toDisplay={(cm) => convertLengthForDisplay(cm, lengthUnit)}
                    toCanonical={(val) => convertLengthToCanonicalCm(val, lengthUnit)}
                    onChangeCanonical={(next) => updateDraft({ hipsCm: next })}
                    error={stepErrors.hipsCm}
                  />
                  <UnitNumberInput
                    id="onboarding-chest"
                    label="Chest"
                    nullable
                    canonicalValue={draft.chestCm}
                    unitLabel={lengthUnit}
                    toDisplay={(cm) => convertLengthForDisplay(cm, lengthUnit)}
                    toCanonical={(val) => convertLengthToCanonicalCm(val, lengthUnit)}
                    onChangeCanonical={(next) => updateDraft({ chestCm: next })}
                  />
                  <UnitNumberInput
                    id="onboarding-arms"
                    label="Arms"
                    nullable
                    canonicalValue={draft.armsCm}
                    unitLabel={lengthUnit}
                    toDisplay={(cm) => convertLengthForDisplay(cm, lengthUnit)}
                    toCanonical={(val) => convertLengthToCanonicalCm(val, lengthUnit)}
                    onChangeCanonical={(next) => updateDraft({ armsCm: next })}
                  />
                  <UnitNumberInput
                    id="onboarding-thighs"
                    label="Thighs"
                    nullable
                    canonicalValue={draft.thighsCm}
                    unitLabel={lengthUnit}
                    toDisplay={(cm) => convertLengthForDisplay(cm, lengthUnit)}
                    toCanonical={(val) => convertLengthToCanonicalCm(val, lengthUnit)}
                    onChangeCanonical={(next) => updateDraft({ thighsCm: next })}
                  />
                </div>

                {activeMethod && activeEstimatedBf !== null && (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-secondary)]">
                    <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                      {activeEstimatedBf.toFixed(1)}%
                    </span>{' '}
                    &mdash; Estimated body fat (&plusmn;
                    {(
                      draft.uncertaintyPct ??
                      DEFAULT_BODY_FAT_UNCERTAINTY[activeMethod]
                    ).toFixed(1)}
                    % via {activeMethod}) &mdash; not a clinical DEXA measurement.
                  </div>
                )}
              </div>
            )}
          </div>
        </SpecularCard>
      )}

      {/* Step 3: Training & Equipment */}
      {step === 3 && (
        <SpecularCard className="space-y-5">
          <div className="space-y-2">
            <h2 className="text-base font-semibold">Training Environment</h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(['GYM', 'HOME', 'MIXED'] as TrainingEnvironment[]).map((env) => (
                <ActionButton
                  key={env}
                  type="button"
                  variant={draft.trainingEnvironment === env ? 'primary' : 'secondary'}
                  onClick={() => {
                    updateDraft({
                      trainingEnvironment: env,
                      availableEquipment:
                        env === 'GYM' && draft.availableEquipment.length === 0
                          ? ['FULL_GYM']
                          : draft.availableEquipment,
                    });
                  }}
                >
                  {formatEnumLabel(env)}
                </ActionButton>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Available Equipment (select all that apply)
            </p>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_EQUIPMENT_OPTIONS.map((item) => {
                const active = draft.availableEquipment.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      handleToggleArrayItem('availableEquipment', item)
                    }
                    className={cn(
                      'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {active && <Check className="h-3.5 w-3.5" />}
                    {formatEnumLabel(item)}
                  </button>
                );
              })}
            </div>
          </div>
        </SpecularCard>
      )}

      {/* Step 4: Diet, Allergies & Sleep */}
      {step === 4 && (
        <SpecularCard className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Utensils className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold">Dietary Preferences</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {DIETARY_PREFERENCE_OPTIONS.map((pref) => {
                const active = draft.dietaryPreferences.includes(pref);
                return (
                  <button
                    key={pref}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      handleToggleArrayItem('dietaryPreferences', pref)
                    }
                    className={cn(
                      'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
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
            <label
              htmlFor="onboarding-cuisine"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Regional Cuisine Preference
            </label>
            <select
              id="onboarding-cuisine"
              value={draft.regionalCuisine ?? ''}
              onChange={(e) =>
                updateDraft({ regionalCuisine: e.target.value || null })
              }
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
            >
              <option value="">No specific cuisine preference</option>
              {REGIONAL_CUISINE_OPTIONS.map((cuisine) => (
                <option key={cuisine} value={cuisine}>
                  {formatEnumLabel(cuisine)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Allergies &amp; Intolerances
            </p>
            <div className="flex flex-wrap gap-2">
              {ALLERGY_OPTIONS.map((allergy) => {
                const active = draft.allergies.includes(allergy);
                return (
                  <button
                    key={allergy}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleArrayItem('allergies', allergy)}
                    className={cn(
                      'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                      active
                        ? 'border-[var(--status-warning)] bg-[var(--status-warning)]/15 text-[var(--status-warning)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {active && <Check className="h-3.5 w-3.5" />}
                    {formatEnumLabel(allergy)}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                maxLength={40}
                value={customAllergy}
                onChange={(e) => setCustomAllergy(e.target.value)}
                placeholder="Add custom allergy (e.g., Sesame)"
                aria-label="Custom allergy"
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <ActionButton
                type="button"
                variant="secondary"
                onClick={handleAddCustomAllergy}
              >
                Add
              </ActionButton>
            </div>
            {draft.allergies.length > 0 && (
              <p className="text-xs text-[var(--text-secondary)]">
                Selected: {draft.allergies.join(', ')}
              </p>
            )}
          </div>

          <div className="grid gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="onboarding-sleep"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Sleep Target (hours)
              </label>
              <input
                id="onboarding-sleep"
                type="number"
                min={4}
                max={12}
                step="0.5"
                value={draft.sleepTargetHours}
                aria-invalid={Boolean(stepErrors.sleepTargetHours)}
                onChange={(e) =>
                  updateDraft({ sleepTargetHours: Number(e.target.value) || 7.5 })
                }
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              {stepErrors.sleepTargetHours && (
                <p role="alert" className="text-xs text-[var(--status-danger)]">
                  {stepErrors.sleepTargetHours}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="onboarding-wake"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Wake Time (HH:mm)
              </label>
              <input
                id="onboarding-wake"
                type="time"
                value={draft.wakeTime}
                aria-invalid={Boolean(stepErrors.wakeTime)}
                onChange={(e) => updateDraft({ wakeTime: e.target.value })}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              {stepErrors.wakeTime && (
                <p role="alert" className="text-xs text-[var(--status-danger)]">
                  {stepErrors.wakeTime}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="onboarding-bed"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Bed Time (HH:mm)
              </label>
              <input
                id="onboarding-bed"
                type="time"
                value={draft.bedTime}
                aria-invalid={Boolean(stepErrors.bedTime)}
                onChange={(e) => updateDraft({ bedTime: e.target.value })}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              {stepErrors.bedTime && (
                <p role="alert" className="text-xs text-[var(--status-danger)]">
                  {stepErrors.bedTime}
                </p>
              )}
            </div>
          </div>
        </SpecularCard>
      )}

      {/* Step 5: Goal & Live Metabolic Review */}
      {step === 5 && (
        <div className="space-y-4">
          <SpecularCard className="space-y-4">
            <h2 className="text-base font-semibold">Select Transformation Goal</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(Object.keys(GOAL_RATE_BOUNDS) as TransformationGoalType[]).map(
                (goal) => (
                  <ActionButton
                    key={goal}
                    type="button"
                    variant={draft.goalType === goal ? 'primary' : 'secondary'}
                    onClick={() =>
                      updateDraft({
                        goalType: goal,
                        targetRateKgPerWeek: GOAL_RATE_BOUNDS[goal].defaultRate,
                      })
                    }
                  >
                    {formatGoalTypeLabel(goal)}
                  </ActionButton>
                ),
              )}
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="onboarding-rate"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Weekly Target Rate
                </label>
                <span className="tabular-nums text-sm font-bold text-[var(--accent-primary)]">
                  {formatWeeklyRate(draft.targetRateKgPerWeek, weightUnit)}
                </span>
              </div>
              <input
                id="onboarding-rate"
                type="range"
                min={rateBounds.min}
                max={rateBounds.max}
                step={rateBounds.step}
                value={draft.targetRateKgPerWeek}
                onChange={(e) =>
                  updateDraft({ targetRateKgPerWeek: Number(e.target.value) })
                }
                className="min-h-[44px] w-full accent-[var(--accent-primary)]"
              />
              <div className="flex justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
                <span>
                  {weightUnit === 'lb'
                    ? `${(rateBounds.min * KG_TO_LB).toFixed(1)} lb/wk`
                    : `${rateBounds.min.toFixed(2)} kg/wk`}
                </span>
                <span>
                  {weightUnit === 'lb'
                    ? `${(rateBounds.max * KG_TO_LB).toFixed(1)} lb/wk`
                    : `${rateBounds.max.toFixed(2)} kg/wk`}
                </span>
              </div>
            </div>
          </SpecularCard>

          {/* Epistemic Separation: Measured Inputs vs Initial Calculated Estimates */}
          <SpecularCard className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[var(--accent-primary)]" />
                <h2 className="text-base font-semibold">Your Measured Inputs</h2>
              </div>
              <StatusBadge tone="neutral">User Entered</StatusBadge>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-xs text-[var(--text-secondary)]">Age</p>
                <p className="tabular-nums mt-1 text-base font-bold">
                  {draft.age ?? '--'} yrs
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-xs text-[var(--text-secondary)]">Height</p>
                <p className="tabular-nums mt-1 text-base font-bold">
                  {draft.heightCm !== null
                    ? formatLengthValue(draft.heightCm, lengthUnit)
                    : '--'}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-xs text-[var(--text-secondary)]">Current Weight</p>
                <p className="tabular-nums mt-1 text-base font-bold">
                  {draft.currentWeightKg !== null
                    ? formatWeightValue(draft.currentWeightKg, weightUnit)
                    : '--'}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-xs text-[var(--text-secondary)]">Target Weight</p>
                <p className="tabular-nums mt-1 text-base font-bold">
                  {draft.targetWeightKg !== null
                    ? formatWeightValue(draft.targetWeightKg, weightUnit)
                    : '--'}
                </p>
              </div>
            </div>
          </SpecularCard>

          {preview && (
            <SpecularCard className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
                  <h2 className="text-base font-semibold">
                    Initial Calculated Estimates
                  </h2>
                </div>
                <StatusBadge tone="info">
                  Estimate · Mifflin-St Jeor (±{preview.uncertaintyPct}%)
                </StatusBadge>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                  <p className="text-xs text-[var(--text-secondary)]">Est. BMR / TDEE</p>
                  <p className="tabular-nums mt-1 text-base font-bold">
                    {preview.bmrKcal} / {preview.tdeeKcal}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    kcal/day (±{preview.uncertaintyPct}%)
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                  <p className="text-xs text-[var(--text-secondary)]">Target Calories</p>
                  <p className="tabular-nums mt-1 text-lg font-bold text-[var(--accent-primary)]">
                    {preview.targetCalories} kcal
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                  <p className="text-xs text-[var(--text-secondary)]">P / C / F</p>
                  <p className="tabular-nums mt-1 text-sm font-bold">
                    {preview.targetProteinG}g / {preview.targetCarbsG}g /{' '}
                    {preview.targetFatG}g
                  </p>
                  <p className="tabular-nums text-[11px] text-[var(--text-muted)]">
                    Fiber {preview.targetFiberG}g
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                  <p className="text-xs text-[var(--text-secondary)]">Hydration Target</p>
                  <p className="tabular-nums mt-1 text-base font-bold">
                    {(preview.targetWaterMl / 1000).toFixed(1)} L
                  </p>
                  <p className="tabular-nums text-[11px] text-[var(--text-muted)]">
                    {preview.targetWaterMl} ml/day
                  </p>
                </div>
              </div>

              {preview.safetyFloorApplied && (
                <div className="flex items-start gap-2 rounded-xl border border-[var(--status-warning)]/35 bg-[var(--status-warning)]/10 p-3 text-xs text-[var(--status-warning)]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    Safety notice: your deficit was moderated to our safe minimum floor ({preview.safetyFloorKcal} kcal/day) to protect recovery and lean mass.
                  </p>
                </div>
              )}

              {activeMethod && activeEstimatedBf !== null && (
                <p className="text-xs text-[var(--text-secondary)]">
                  Estimated body fat (&plusmn;
                  {(
                    draft.uncertaintyPct ??
                    DEFAULT_BODY_FAT_UNCERTAINTY[activeMethod]
                  ).toFixed(1)}
                  % via {activeMethod}):{' '}
                  <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                    {activeEstimatedBf.toFixed(1)}%
                  </span>{' '}
                  &mdash; not a clinical DEXA measurement.
                </p>
              )}

              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Projected Milestones (Estimate · ±20% pace variance)
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {preview.projectedMilestones.map((m) => (
                    <div
                      key={m.week}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs text-[var(--text-secondary)]">
                          {m.label}
                        </span>
                        <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                          Estimate
                        </span>
                      </div>
                      <p className="tabular-nums mt-1 text-base font-bold">
                        {formatWeightValue(m.projectedWeightKg, weightUnit)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </SpecularCard>
          )}
        </div>
      )}

      {Object.keys(stepErrors).length > 0 && step === 5 && (
        <ErrorBanner
          message={Object.values(stepErrors)[0] ?? 'Please review your inputs.'}
        />
      )}

      {completeMutation.isError && (
        <ErrorBanner
          message={
            completeMutation.error instanceof ApiError
              ? completeMutation.error.message
              : 'Could not save onboarding assessment. Please retry.'
          }
          onRetry={handleSubmit}
        />
      )}

      {/* Navigation Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {step > 1 ? (
          <ActionButton type="button" variant="secondary" onClick={handleBack}>
            <ArrowLeft className="h-4 w-4" />
            Back
          </ActionButton>
        ) : (
          <Link href="/">
            <ActionButton type="button" variant="ghost">
              Cancel
            </ActionButton>
          </Link>
        )}

        {step < 5 ? (
          <ActionButton type="button" onClick={handleNext}>
            Continue
            <ArrowRight className="h-4 w-4" />
          </ActionButton>
        ) : (
          <ActionButton
            type="button"
            loading={completeMutation.isPending}
            onClick={handleSubmit}
          >
            <CheckCircle2 className="h-4 w-4" />
            Complete Body Assessment
          </ActionButton>
        )}
      </div>
    </div>
  );
}
