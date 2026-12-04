import {
  ExperienceLevel,
  TrainingEnvironment,
  TransformationGoalType,
  WorkoutSplitType,
} from '@prisma/client';

export interface CatalogExerciseCandidate {
  id: string;
  name: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  movementPattern: string;
  environment: TrainingEnvironment[];
  difficulty: ExperienceLevel;
  defaultSets: number;
  defaultRepMin: number;
  defaultRepMax: number;
  defaultRestSeconds: number;
  isCompound: boolean;
}

export interface CustomDayInput {
  dayNumber?: number;
  name: string;
  targetMovementPatterns?: string[];
  exerciseCatalogIds?: string[];
}

export interface SplitGeneratorInput {
  splitType: WorkoutSplitType;
  daysPerWeek: number;
  environment: TrainingEnvironment;
  experienceLevel: ExperienceLevel;
  availableEquipment: string[];
  goalType?: TransformationGoalType | null;
  planName?: string;
  catalog: CatalogExerciseCandidate[];
  customDays?: CustomDayInput[];
}

export interface GeneratedPlanExercise {
  catalogItemId: string;
  exerciseName: string;
  muscleGroup: string;
  equipment: string;
  movementPattern: string;
  orderIndex: number;
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
  restSeconds: number;
  targetRpe: number;
}

export interface GeneratedPlanDay {
  dayNumber: number;
  name: string;
  focusMuscles: string[];
  estimatedMinutes: number;
  exercises: GeneratedPlanExercise[];
}

export interface GeneratedSplitResult {
  name: string;
  splitType: WorkoutSplitType;
  daysPerWeek: number;
  environment: TrainingEnvironment;
  experienceLevel: ExperienceLevel;
  notes: string;
  days: GeneratedPlanDay[];
}

const DIFFICULTY_RANK: Record<ExperienceLevel, number> = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
};

interface DayTemplateSpec {
  name: string;
  focusMuscles: string[];
  patterns: Array<{ pattern: string; muscles?: string[]; maxCount: number }>;
}

const PPL_TEMPLATES: DayTemplateSpec[] = [
  {
    name: 'Push Day (Chest, Shoulders & Triceps)',
    focusMuscles: ['Chest', 'Shoulders', 'Triceps'],
    patterns: [
      { pattern: 'PUSH', muscles: ['Chest'], maxCount: 2 },
      { pattern: 'PUSH', muscles: ['Shoulders'], maxCount: 2 },
      { pattern: 'PUSH', muscles: ['Triceps'], maxCount: 1 },
    ],
  },
  {
    name: 'Pull Day (Back & Biceps)',
    focusMuscles: ['Back', 'Biceps'],
    patterns: [
      { pattern: 'PULL', muscles: ['Back'], maxCount: 3 },
      { pattern: 'PULL', muscles: ['Shoulders'], maxCount: 1 },
      { pattern: 'PULL', muscles: ['Biceps'], maxCount: 2 },
    ],
  },
  {
    name: 'Legs & Core Day',
    focusMuscles: ['Quads', 'Hamstrings', 'Glutes', 'Core'],
    patterns: [
      { pattern: 'LEGS', muscles: ['Quads'], maxCount: 2 },
      { pattern: 'LEGS', muscles: ['Hamstrings', 'Glutes'], maxCount: 2 },
      { pattern: 'CORE', muscles: ['Core'], maxCount: 1 },
    ],
  },
];

const UPPER_LOWER_TEMPLATES: DayTemplateSpec[] = [
  {
    name: 'Upper Body A (Strength & Press)',
    focusMuscles: ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps'],
    patterns: [
      { pattern: 'PUSH', muscles: ['Chest'], maxCount: 2 },
      { pattern: 'PULL', muscles: ['Back'], maxCount: 2 },
      { pattern: 'PUSH', muscles: ['Shoulders'], maxCount: 1 },
      { pattern: 'PULL', muscles: ['Biceps'], maxCount: 1 },
    ],
  },
  {
    name: 'Lower Body A (Squat & Hinge)',
    focusMuscles: ['Quads', 'Hamstrings', 'Glutes', 'Core'],
    patterns: [
      { pattern: 'LEGS', muscles: ['Quads'], maxCount: 2 },
      { pattern: 'LEGS', muscles: ['Hamstrings', 'Glutes'], maxCount: 2 },
      { pattern: 'LEGS', muscles: ['Calves'], maxCount: 1 },
      { pattern: 'CORE', muscles: ['Core'], maxCount: 1 },
    ],
  },
  {
    name: 'Upper Body B (Volume & Pull)',
    focusMuscles: ['Back', 'Chest', 'Shoulders', 'Triceps'],
    patterns: [
      { pattern: 'PULL', muscles: ['Back'], maxCount: 2 },
      { pattern: 'PUSH', muscles: ['Chest', 'Shoulders'], maxCount: 2 },
      { pattern: 'PUSH', muscles: ['Triceps'], maxCount: 1 },
      { pattern: 'PULL', muscles: ['Biceps'], maxCount: 1 },
    ],
  },
  {
    name: 'Lower Body B & Conditioning',
    focusMuscles: ['Glutes', 'Quads', 'Hamstrings', 'Full Body'],
    patterns: [
      { pattern: 'LEGS', muscles: ['Hamstrings', 'Glutes'], maxCount: 2 },
      { pattern: 'LEGS', muscles: ['Quads'], maxCount: 2 },
      { pattern: 'CORE', muscles: ['Core'], maxCount: 1 },
      { pattern: 'CARDIO', maxCount: 1 },
    ],
  },
];

const FULL_BODY_TEMPLATES: DayTemplateSpec[] = [
  {
    name: 'Full Body A (Squat & Push Focus)',
    focusMuscles: ['Quads', 'Chest', 'Back', 'Core'],
    patterns: [
      { pattern: 'LEGS', muscles: ['Quads', 'Glutes'], maxCount: 2 },
      { pattern: 'PUSH', muscles: ['Chest', 'Shoulders'], maxCount: 2 },
      { pattern: 'PULL', muscles: ['Back'], maxCount: 1 },
      { pattern: 'CORE', maxCount: 1 },
    ],
  },
  {
    name: 'Full Body B (Hinge & Pull Focus)',
    focusMuscles: ['Hamstrings', 'Back', 'Shoulders', 'Full Body'],
    patterns: [
      { pattern: 'LEGS', muscles: ['Hamstrings', 'Glutes'], maxCount: 2 },
      { pattern: 'PULL', muscles: ['Back', 'Biceps'], maxCount: 2 },
      { pattern: 'PUSH', muscles: ['Shoulders', 'Triceps'], maxCount: 1 },
      { pattern: 'CARDIO', maxCount: 1 },
    ],
  },
  {
    name: 'Full Body C (Hypertrophy Balance)',
    focusMuscles: ['Quads', 'Chest', 'Back', 'Core'],
    patterns: [
      { pattern: 'PUSH', muscles: ['Chest', 'Triceps'], maxCount: 2 },
      { pattern: 'PULL', muscles: ['Back', 'Biceps'], maxCount: 2 },
      { pattern: 'LEGS', muscles: ['Quads', 'Calves'], maxCount: 1 },
      { pattern: 'CORE', maxCount: 1 },
    ],
  },
];

const BRO_SPLIT_TEMPLATES: DayTemplateSpec[] = [
  {
    name: 'Chest & Front Delts',
    focusMuscles: ['Chest', 'Shoulders'],
    patterns: [
      { pattern: 'PUSH', muscles: ['Chest'], maxCount: 4 },
      { pattern: 'CORE', maxCount: 1 },
    ],
  },
  {
    name: 'Back & Rear Delts',
    focusMuscles: ['Back', 'Shoulders'],
    patterns: [
      { pattern: 'PULL', muscles: ['Back'], maxCount: 4 },
      { pattern: 'PULL', muscles: ['Shoulders'], maxCount: 1 },
    ],
  },
  {
    name: 'Legs (Quads, Hamstrings & Calves)',
    focusMuscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves'],
    patterns: [
      { pattern: 'LEGS', muscles: ['Quads'], maxCount: 2 },
      { pattern: 'LEGS', muscles: ['Hamstrings', 'Glutes'], maxCount: 2 },
      { pattern: 'LEGS', muscles: ['Calves'], maxCount: 1 },
    ],
  },
  {
    name: 'Shoulders & Core',
    focusMuscles: ['Shoulders', 'Core'],
    patterns: [
      { pattern: 'PUSH', muscles: ['Shoulders'], maxCount: 3 },
      { pattern: 'CORE', maxCount: 2 },
    ],
  },
  {
    name: 'Arms & Conditioning',
    focusMuscles: ['Biceps', 'Triceps', 'Full Body'],
    patterns: [
      { pattern: 'PULL', muscles: ['Biceps'], maxCount: 2 },
      { pattern: 'PUSH', muscles: ['Triceps'], maxCount: 2 },
      { pattern: 'CARDIO', maxCount: 1 },
    ],
  },
];

function normalizeEquipments(
  environment: TrainingEnvironment,
  availableEquipment: string[],
): { allowAllGym: boolean; allowedSet: Set<string> } {
  const upper = availableEquipment
    .map((e) => e.trim().toUpperCase())
    .filter(Boolean);

  if (upper.includes('FULL_GYM')) {
    return { allowAllGym: true, allowedSet: new Set(upper) };
  }

  if (upper.length === 0) {
    if (environment === 'GYM') {
      return { allowAllGym: true, allowedSet: new Set(['BODYWEIGHT']) };
    }
    if (environment === 'MIXED') {
      return {
        allowAllGym: false,
        allowedSet: new Set(['BODYWEIGHT', 'DUMBBELLS']),
      };
    }
    return { allowAllGym: false, allowedSet: new Set(['BODYWEIGHT']) };
  }

  const allowedSet = new Set(upper);
  allowedSet.add('BODYWEIGHT');
  return { allowAllGym: false, allowedSet };
}

function calibrateTargets(
  item: CatalogExerciseCandidate,
  experienceLevel: ExperienceLevel,
  goalType?: TransformationGoalType | null,
): {
  sets: number;
  repMin: number;
  repMax: number;
  restSeconds: number;
  targetRpe: number;
} {
  let sets = item.defaultSets;
  if (experienceLevel === 'BEGINNER') {
    sets = Math.min(item.defaultSets, item.isCompound ? 3 : 2);
  } else if (experienceLevel === 'ADVANCED' && item.isCompound) {
    sets = Math.min(5, item.defaultSets + 1);
  }

  if (item.movementPattern === 'CARDIO' || item.movementPattern === 'CORE') {
    return {
      sets,
      repMin: item.defaultRepMin,
      repMax: item.defaultRepMax,
      restSeconds: item.defaultRestSeconds,
      targetRpe: 7.5,
    };
  }

  let repMin = item.defaultRepMin;
  let repMax = item.defaultRepMax;
  let restSeconds = item.defaultRestSeconds;
  let targetRpe = experienceLevel === 'BEGINNER' ? 7.5 : 8.0;

  if (goalType === 'STRENGTH') {
    repMin = item.isCompound ? 4 : 6;
    repMax = item.isCompound ? 6 : 10;
    restSeconds = item.isCompound ? Math.max(150, item.defaultRestSeconds) : 90;
    targetRpe = experienceLevel === 'BEGINNER' ? 7.5 : 8.5;
  } else if (
    goalType === 'FAT_LOSS' ||
    goalType === 'GENERAL_FITNESS' ||
    goalType === 'RECOMP'
  ) {
    repMin = Math.max(item.defaultRepMin, 10);
    repMax = Math.max(item.defaultRepMax, 14);
    restSeconds = Math.min(item.defaultRestSeconds, 90);
  }

  return { sets, repMin, repMax, restSeconds, targetRpe };
}

export function generateWorkoutSplit(
  input: SplitGeneratorInput,
): GeneratedSplitResult {
  const daysPerWeek = Math.max(2, Math.min(6, Math.round(input.daysPerWeek)));
  const maxDifficulty = DIFFICULTY_RANK[input.experienceLevel];
  const { allowAllGym, allowedSet } = normalizeEquipments(
    input.environment,
    input.availableEquipment,
  );

  // Strict equipment filter first; never assign unowned gym machines.
  const equipmentPool = input.catalog.filter((item) => {
    const eq = item.equipment.trim().toUpperCase();
    const envOk =
      input.environment === 'MIXED' ||
      item.environment.includes(input.environment) ||
      item.environment.includes('MIXED');
    if (allowAllGym) {
      return envOk;
    }
    return eq === 'BODYWEIGHT' || allowedSet.has(eq);
  });

  const safeEquipmentPool =
    equipmentPool.length > 0
      ? equipmentPool
      : input.catalog.filter(
          (item) => item.equipment.trim().toUpperCase() === 'BODYWEIGHT',
        );

  const levelPool = safeEquipmentPool.filter(
    (item) => DIFFICULTY_RANK[item.difficulty] <= maxDifficulty,
  );
  const workingPool = levelPool.length >= 6 ? levelPool : safeEquipmentPool;

  const byId = new Map(input.catalog.map((item) => [item.id, item]));
  const beginnerSetCap = 12;

  const pickFromPool = (
    pattern: string,
    muscles: string[] | undefined,
    maxCount: number,
    usedIdsInDay: Set<string>,
  ): CatalogExerciseCandidate[] => {
    const candidates = workingPool.filter((item) => {
      if (usedIdsInDay.has(item.id)) return false;
      if (item.movementPattern !== pattern) return false;
      if (muscles && muscles.length > 0) {
        return muscles.some(
          (m) => m.toLowerCase() === item.primaryMuscle.toLowerCase(),
        );
      }
      return true;
    });

    // Prioritize owned non-bodyweight hardware if user explicitly owns equipment,
    // and order compound movements ahead of isolations.
    const sorted = [...candidates].sort((a, b) => {
      const aOwnedNonBw =
        a.equipment !== 'BODYWEIGHT' && allowedSet.has(a.equipment) ? 1 : 0;
      const bOwnedNonBw =
        b.equipment !== 'BODYWEIGHT' && allowedSet.has(b.equipment) ? 1 : 0;
      if (bOwnedNonBw !== aOwnedNonBw) return bOwnedNonBw - aOwnedNonBw;
      if (Number(b.isCompound) !== Number(a.isCompound)) {
        return Number(b.isCompound) - Number(a.isCompound);
      }
      return a.name.localeCompare(b.name);
    });

    const picked = sorted.slice(0, maxCount);
    picked.forEach((p) => usedIdsInDay.add(p.id));
    return picked;
  };

  let daySpecs: Array<{
    dayNumber: number;
    name: string;
    focusMuscles: string[];
    explicitIds?: string[];
    patterns: Array<{ pattern: string; muscles?: string[]; maxCount: number }>;
  }> = [];

  if (input.splitType === 'CUSTOM' && input.customDays && input.customDays.length > 0) {
    daySpecs = input.customDays.slice(0, 6).map((d, idx) => ({
      dayNumber: d.dayNumber ?? idx + 1,
      name: d.name.trim(),
      focusMuscles:
        d.targetMovementPatterns && d.targetMovementPatterns.length > 0
          ? d.targetMovementPatterns
          : ['Full Body'],
      explicitIds: d.exerciseCatalogIds,
      patterns: (d.targetMovementPatterns && d.targetMovementPatterns.length > 0
        ? d.targetMovementPatterns
        : ['PUSH', 'PULL', 'LEGS', 'CORE']
      ).map((p) => ({ pattern: p, maxCount: 2 })),
    }));
  } else {
    const baseTemplates =
      input.splitType === 'PUSH_PULL_LEGS'
        ? PPL_TEMPLATES
        : input.splitType === 'UPPER_LOWER'
          ? UPPER_LOWER_TEMPLATES
          : input.splitType === 'BRO_SPLIT'
            ? BRO_SPLIT_TEMPLATES
            : FULL_BODY_TEMPLATES;

    daySpecs = Array.from({ length: daysPerWeek }, (_, idx) => {
      const tpl = baseTemplates[idx % baseTemplates.length];
      return {
        dayNumber: idx + 1,
        name:
          daysPerWeek > baseTemplates.length
            ? `${tpl.name} (Day ${idx + 1})`
            : tpl.name,
        focusMuscles: tpl.focusMuscles,
        patterns: tpl.patterns,
      };
    });
  }

  const days: GeneratedPlanDay[] = daySpecs.map((spec) => {
    const usedIds = new Set<string>();
    const chosen: CatalogExerciseCandidate[] = [];

    if (spec.explicitIds && spec.explicitIds.length > 0) {
      for (const id of spec.explicitIds.slice(0, 12)) {
        const found = byId.get(id);
        if (found && !usedIds.has(found.id)) {
          // Verify equipment compatibility for explicit items unless user owns FULL_GYM or BODYWEIGHT
          const eq = found.equipment.toUpperCase();
          if (allowAllGym || eq === 'BODYWEIGHT' || allowedSet.has(eq)) {
            chosen.push(found);
            usedIds.add(found.id);
          }
        }
      }
    }

    if (chosen.length === 0) {
      for (const slot of spec.patterns) {
        const picked = pickFromPool(
          slot.pattern,
          slot.muscles,
          slot.maxCount,
          usedIds,
        );
        chosen.push(...picked);
      }

      // If strict pattern slots yielded too few exercises (< 3), pad from matching safe patterns
      if (chosen.length < 3) {
        for (const candidate of workingPool) {
          if (chosen.length >= 4) break;
          if (!usedIds.has(candidate.id)) {
            chosen.push(candidate);
            usedIds.add(candidate.id);
          }
        }
      }
    }

    // Compounds first, isolations second, CORE/CARDIO last
    const ordered = [...chosen].sort((a, b) => {
      const aFinisher = a.movementPattern === 'CORE' || a.movementPattern === 'CARDIO' ? 1 : 0;
      const bFinisher = b.movementPattern === 'CORE' || b.movementPattern === 'CARDIO' ? 1 : 0;
      if (aFinisher !== bFinisher) return aFinisher - bFinisher;
      return Number(b.isCompound) - Number(a.isCompound);
    });

    let runningSets = 0;
    const exercises: GeneratedPlanExercise[] = [];

    for (let i = 0; i < ordered.length; i += 1) {
      const item = ordered[i];
      const calibrated = calibrateTargets(
        item,
        input.experienceLevel,
        input.goalType,
      );

      let targetSets = calibrated.sets;
      if (input.experienceLevel === 'BEGINNER') {
        const remainingBudget = beginnerSetCap - runningSets;
        if (remainingBudget <= 0) {
          break;
        }
        targetSets = Math.min(targetSets, remainingBudget);
      }

      runningSets += targetSets;
      exercises.push({
        catalogItemId: item.id,
        exerciseName: item.name,
        muscleGroup: item.primaryMuscle,
        equipment: item.equipment,
        movementPattern: item.movementPattern,
        orderIndex: i,
        targetSets,
        repRangeMin: calibrated.repMin,
        repRangeMax: calibrated.repMax,
        restSeconds: calibrated.restSeconds,
        targetRpe: calibrated.targetRpe,
      });
    }

    const totalSeconds = exercises.reduce(
      (acc, ex) => acc + ex.targetSets * (45 + ex.restSeconds),
      0,
    );
    const estimatedMinutes = Math.max(25, Math.min(95, Math.round(totalSeconds / 60)));

    return {
      dayNumber: spec.dayNumber,
      name: spec.name,
      focusMuscles: spec.focusMuscles,
      estimatedMinutes,
      exercises,
    };
  });

  const labelMap: Record<WorkoutSplitType, string> = {
    PUSH_PULL_LEGS: 'Push / Pull / Legs',
    UPPER_LOWER: 'Upper / Lower',
    FULL_BODY: 'Full Body',
    BRO_SPLIT: 'Body-Part Split',
    CUSTOM: 'Custom Split',
  };

  return {
    name:
      input.planName?.trim() ||
      `${labelMap[input.splitType]} (${days.length}d · ${input.environment})`,
    splitType: input.splitType,
    daysPerWeek: days.length,
    environment: input.environment,
    experienceLevel: input.experienceLevel,
    notes: `Deterministic plan generated for ${input.experienceLevel.toLowerCase()} level in ${input.environment.toLowerCase()} environment using verified equipment constraints.`,
    days,
  };
}
