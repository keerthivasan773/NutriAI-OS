import { ExperienceLevel, OverloadAction } from '@prisma/client';

export interface OverloadSetInput {
  reps: number;
  weight: number;
  rpe: number | null;
  isCompleted: boolean;
}

export interface OverloadSessionInput {
  sessionId: string;
  date: string;
  exerciseName: string;
  catalogItemId?: string | null;
  sets: OverloadSetInput[];
}

export interface OverloadEvidenceSession {
  sessionId: string;
  date: string;
  topWeightKg: number;
  avgReps: number;
  totalCompletedSets: number;
  avgRpe: number | null;
  bestEstimated1RmKg: number | null;
}

export interface OverloadSuggestionResult {
  exerciseName: string;
  catalogItemId: string | null;
  action: OverloadAction;
  confidence: 'LOW' | 'MEDIUM' | 'HIGH';
  sessionsAnalyzed: number;
  currentTopWeightKg: number | null;
  suggestedWeightKg: number | null;
  targetRepMin: number;
  targetRepMax: number;
  suggestedTargetReps: number | null;
  reason: string;
  evidence: OverloadEvidenceSession[];
}

export interface EvaluateOverloadInput {
  exerciseName: string;
  catalogItemId?: string | null;
  targetRepMin?: number;
  targetRepMax?: number;
  isCompound?: boolean;
  experienceLevel?: ExperienceLevel | null;
  sessions: OverloadSessionInput[]; // Ordered newest first
}

function roundToHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function epleyOrNull(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1 || reps > 12) return null;
  if (reps === 1) return round2(weightKg);
  return round2(weightKg * (1 + reps / 30));
}

function summarizeSession(session: OverloadSessionInput): OverloadEvidenceSession | null {
  const completedSets = session.sets.filter(
    (s) => s.isCompleted && s.reps >= 1,
  );
  if (completedSets.length === 0) return null;

  const topWeightKg = Math.max(...completedSets.map((s) => s.weight));
  const avgReps = round2(
    completedSets.reduce((acc, s) => acc + s.reps, 0) / completedSets.length,
  );
  const rpes = completedSets
    .map((s) => s.rpe)
    .filter((r): r is number => typeof r === 'number' && Number.isFinite(r));
  const avgRpe =
    rpes.length > 0
      ? round2(rpes.reduce((acc, r) => acc + r, 0) / rpes.length)
      : null;

  let bestEstimated1RmKg: number | null = null;
  for (const s of completedSets) {
    const est = epleyOrNull(s.weight, s.reps);
    if (est !== null && (bestEstimated1RmKg === null || est > bestEstimated1RmKg)) {
      bestEstimated1RmKg = est;
    }
  }

  return {
    sessionId: session.sessionId,
    date: session.date,
    topWeightKg: round2(topWeightKg),
    avgReps,
    totalCompletedSets: completedSets.length,
    avgRpe,
    bestEstimated1RmKg,
  };
}

export function evaluateProgressiveOverload(
  input: EvaluateOverloadInput,
): OverloadSuggestionResult {
  const targetRepMin = input.targetRepMin ?? 8;
  const targetRepMax = input.targetRepMax ?? 12;
  const isCompound = input.isCompound ?? true;

  const evidence: OverloadEvidenceSession[] = [];
  const rawCompletedSessions: OverloadSessionInput[] = [];

  for (const s of input.sessions) {
    const summary = summarizeSession(s);
    if (summary) {
      evidence.push(summary);
      rawCompletedSessions.push(s);
    }
    if (evidence.length >= 5) break;
  }

  if (evidence.length < 2) {
    return {
      exerciseName: input.exerciseName,
      catalogItemId: input.catalogItemId ?? null,
      action: 'INSUFFICIENT_HISTORY',
      confidence: 'LOW',
      sessionsAnalyzed: evidence.length,
      currentTopWeightKg: evidence[0]?.topWeightKg ?? null,
      suggestedWeightKg: null,
      targetRepMin,
      targetRepMax,
      suggestedTargetReps: null,
      reason: `Complete at least 2 sessions of ${input.exerciseName} to unlock progressive overload targets (${evidence.length}/2 logged).`,
      evidence,
    };
  }

  const latest = evidence[0];
  const previous = evidence[1];
  const latestRawSets = rawCompletedSessions[0].sets.filter(
    (s) => s.isCompleted && s.reps >= 1,
  );
  const previousRawSets = rawCompletedSessions[1].sets.filter(
    (s) => s.isCompleted && s.reps >= 1,
  );

  // 1. Recovery / Deload guard: sustained RPE >= 9.0 across last 2 sessions with stalled/declining output, OR >= 10% e1RM drop
  const e1rmDropPct =
    latest.bestEstimated1RmKg !== null &&
    previous.bestEstimated1RmKg !== null &&
    previous.bestEstimated1RmKg > 0
      ? (previous.bestEstimated1RmKg - latest.bestEstimated1RmKg) /
        previous.bestEstimated1RmKg
      : 0;

  if (
    e1rmDropPct >= 0.1 ||
    (latest.avgRpe !== null &&
      previous.avgRpe !== null &&
      latest.avgRpe >= 9.0 &&
      previous.avgRpe >= 9.0 &&
      latest.avgReps <= previous.avgReps &&
      latest.topWeightKg <= previous.topWeightKg)
  ) {
    const deloadWeight = roundToHalf(latest.topWeightKg * 0.9);
    return {
      exerciseName: input.exerciseName,
      catalogItemId: input.catalogItemId ?? null,
      action: 'RECOVERY_DELOAD',
      confidence: latest.avgRpe !== null ? 'HIGH' : 'MEDIUM',
      sessionsAnalyzed: evidence.length,
      currentTopWeightKg: latest.topWeightKg,
      suggestedWeightKg: deloadWeight,
      targetRepMin,
      targetRepMax,
      suggestedTargetReps: targetRepMin,
      reason: `Fatigue/performance dip detected across your last 2 sessions. Deloading ~10% to ${deloadWeight} kg reduces systemic fatigue before rebuilding.`,
      evidence,
    };
  }

  // 2. Reduce Volume check: >= 50% of latest working sets missed targetRepMin with high RPE >= 8.5
  const missedFloorSets = latestRawSets.filter((s) => s.reps < targetRepMin).length;
  if (
    latestRawSets.length > 0 &&
    missedFloorSets / latestRawSets.length >= 0.5 &&
    latest.avgRpe !== null &&
    latest.avgRpe >= 8.5
  ) {
    return {
      exerciseName: input.exerciseName,
      catalogItemId: input.catalogItemId ?? null,
      action: 'REDUCE_VOLUME',
      confidence: 'HIGH',
      sessionsAnalyzed: evidence.length,
      currentTopWeightKg: latest.topWeightKg,
      suggestedWeightKg: latest.topWeightKg,
      targetRepMin,
      targetRepMax,
      suggestedTargetReps: targetRepMin,
      reason: `${missedFloorSets}/${latestRawSets.length} sets fell below ${targetRepMin} reps at avg RPE ${latest.avgRpe}. Trim 1 working set and rebuild cleanly at ${latest.topWeightKg} kg.`,
      evidence,
    };
  }

  // 3. Double progression: hit >= targetRepMax across working sets in >= 2 consecutive sessions with manageable RPE (<= 8.0 or omitted)
  const latestAllHitMax =
    latestRawSets.length >= 2 &&
    latestRawSets.every((s) => s.reps >= targetRepMax);
  const previousAllHitMax =
    previousRawSets.length >= 2 &&
    previousRawSets.every((s) => s.reps >= targetRepMax);

  if (
    latestAllHitMax &&
    previousAllHitMax &&
    (latest.avgRpe === null || latest.avgRpe <= 8.0) &&
    (previous.avgRpe === null || previous.avgRpe <= 8.5)
  ) {
    const rawStep =
      isCompound
        ? Math.max(2.5, roundToHalf(latest.topWeightKg * 0.025))
        : latest.topWeightKg < 20
          ? 1.25
          : 2.0;
    // Beginner safety guard: never jump > 2.5 kg at once
    const step =
      input.experienceLevel === 'BEGINNER' ? Math.min(2.5, rawStep) : Math.min(5.0, rawStep);
    const nextWeight = round2(latest.topWeightKg + step);

    return {
      exerciseName: input.exerciseName,
      catalogItemId: input.catalogItemId ?? null,
      action: 'INCREASE_WEIGHT',
      confidence: latest.avgRpe !== null ? 'HIGH' : 'MEDIUM',
      sessionsAnalyzed: evidence.length,
      currentTopWeightKg: latest.topWeightKg,
      suggestedWeightKg: nextWeight,
      targetRepMin,
      targetRepMax,
      suggestedTargetReps: targetRepMin,
      reason: `Cleared ${targetRepMax}+ reps across working sets in 2 consecutive sessions (${previous.date} & ${latest.date}). Increase load by +${step} kg to ${nextWeight} kg and reset reps to ${targetRepMin}.`,
      evidence,
    };
  }

  // 4. Increase Reps: consistently in rep range [targetRepMin, targetRepMax) with manageable RPE (<= 8.5)
  if (
    latest.avgReps >= targetRepMin &&
    latest.avgReps < targetRepMax &&
    (latest.avgRpe === null || latest.avgRpe <= 8.5)
  ) {
    const nextRepTarget = Math.min(targetRepMax, Math.floor(latest.avgReps) + 1);
    return {
      exerciseName: input.exerciseName,
      catalogItemId: input.catalogItemId ?? null,
      action: 'INCREASE_REPS',
      confidence: latest.avgRpe !== null ? 'HIGH' : 'MEDIUM',
      sessionsAnalyzed: evidence.length,
      currentTopWeightKg: latest.topWeightKg,
      suggestedWeightKg: latest.topWeightKg,
      targetRepMin,
      targetRepMax,
      suggestedTargetReps: nextRepTarget,
      reason: `Averaged ${latest.avgReps} reps at ${latest.topWeightKg} kg (${latest.date}). Keep weight steady and aim for ${nextRepTarget} reps per set next session.`,
      evidence,
    };
  }

  // 5. Consolidate / Maintain
  return {
    exerciseName: input.exerciseName,
    catalogItemId: input.catalogItemId ?? null,
    action: 'MAINTAIN',
    confidence: 'MEDIUM',
    sessionsAnalyzed: evidence.length,
    currentTopWeightKg: latest.topWeightKg,
    suggestedWeightKg: latest.topWeightKg,
    targetRepMin,
    targetRepMax,
    suggestedTargetReps: Math.min(targetRepMax, Math.max(targetRepMin, Math.round(latest.avgReps))),
    reason: `Maintain ${latest.topWeightKg} kg to consolidate form and bring set RPE under 8.0 before adding weight.`,
    evidence,
  };
}
