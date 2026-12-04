import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type {
  ActivityLevel,
  BiologicalSex,
  BodyFatEstimationMethod,
  ExperienceLevel,
  TrainingEnvironment,
  TransformationGoalType,
} from '@/lib/contracts/api';

export const ONBOARDING_DRAFT_STORAGE_KEY = 'nutriai-onboarding-draft';

export interface OnboardingDraftData {
  age: number | null;
  sex: BiologicalSex | null;
  heightCm: number | null;
  currentWeightKg: number | null;
  targetWeightKg: number | null;
  activityLevel: ActivityLevel;
  experienceLevel: ExperienceLevel;
  trainingEnvironment: TrainingEnvironment;
  availableEquipment: string[];
  dietaryPreferences: string[];
  allergies: string[];
  regionalCuisine: string | null;
  sleepTargetHours: number;
  wakeTime: string;
  bedTime: string;
  goalType: TransformationGoalType;
  targetRateKgPerWeek: number;
  showOptionalMeasurements: boolean;
  waistCm: number | null;
  chestCm: number | null;
  shouldersCm: number | null;
  armsCm: number | null;
  thighsCm: number | null;
  hipsCm: number | null;
  neckCm: number | null;
  estimationMethod: BodyFatEstimationMethod | null;
  estimatedBodyFatPct: number | null;
  uncertaintyPct: number | null;
}

export const INITIAL_ONBOARDING_DRAFT: OnboardingDraftData = {
  age: 28,
  sex: null,
  heightCm: 175,
  currentWeightKg: 75,
  targetWeightKg: 70,
  activityLevel: 'MODERATELY_ACTIVE',
  experienceLevel: 'INTERMEDIATE',
  trainingEnvironment: 'GYM',
  availableEquipment: ['FULL_GYM'],
  dietaryPreferences: ['NO_RESTRICTION'],
  allergies: [],
  regionalCuisine: 'PAN_INDIAN',
  sleepTargetHours: 7.5,
  wakeTime: '07:00',
  bedTime: '23:00',
  goalType: 'FAT_LOSS',
  targetRateKgPerWeek: -0.5,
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
};

function generateDraftIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `onboard-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

interface OnboardingDraftStoreState {
  step: number;
  idempotencyKey: string;
  draft: OnboardingDraftData;
  setStep: (step: number) => void;
  updateDraft: (patch: Partial<OnboardingDraftData>) => void;
  regenerateIdempotencyKey: () => void;
  resetDraft: () => void;
}

export const useOnboardingDraftStore = create<OnboardingDraftStoreState>()(
  persist(
    (set) => ({
      step: 1,
      idempotencyKey: generateDraftIdempotencyKey(),
      draft: INITIAL_ONBOARDING_DRAFT,
      setStep: (step) =>
        set({ step: Math.min(5, Math.max(1, Math.trunc(step))) }),
      updateDraft: (patch) =>
        set((state) => ({
          draft: { ...state.draft, ...patch },
        })),
      regenerateIdempotencyKey: () =>
        set({ idempotencyKey: generateDraftIdempotencyKey() }),
      resetDraft: () => {
        set({
          step: 1,
          idempotencyKey: generateDraftIdempotencyKey(),
          draft: INITIAL_ONBOARDING_DRAFT,
        });
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem(ONBOARDING_DRAFT_STORAGE_KEY);
        }
      },
    }),
    {
      name: ONBOARDING_DRAFT_STORAGE_KEY,
      storage: createJSONStorage(() =>
        typeof window !== 'undefined' ? window.sessionStorage : noopStorage,
      ),
    },
  ),
);
