import { ReadinessRecommendation } from '@prisma/client';

export const RECOVERY_NON_CLINICAL_DISCLAIMER =
  'Readiness scores and movement modifications are deterministic fitness heuristics for training load guidance only—not medical advice or clinical diagnosis. Consult a qualified physician or physical therapist for sharp, radiating, or persistent pain.';

export type MovementGuidanceAction = 'STOP' | 'MODIFY' | 'PROCEED';

export interface MovementGuidanceEntry {
  movementPattern: 'PUSH' | 'PULL' | 'LEGS' | 'CORE' | 'CARDIO';
  action: MovementGuidanceAction;
  affectedRegions: string[];
  guidance: string;
}

export interface EvaluateRecoveryInput {
  sleepHours: number;
  sleepTargetHours?: number | null;
  sleepQuality: number; // 1..5
  sorenessScore: number; // 1..5 (1=fresh, 5=very sore)
  stressScore: number; // 1..5 (1=calm, 5=high stress)
  energyScore: number; // 1..5 (1=depleted, 5=peak)
  painAreas?: string[];
  painSeverity?: number | null; // 1..10
  sharpPain?: boolean;
}

export interface RecoveryTriageResult {
  readinessScore: number;
  recommendation: ReadinessRecommendation;
  requiresMedicalAttention: boolean;
  movementGuidance: MovementGuidanceEntry[];
  disclaimer: string;
  isClinicalDiagnostic: false;
}

const REGION_TO_PATTERNS: Record<
  string,
  Array<{
    pattern: 'PUSH' | 'PULL' | 'LEGS' | 'CORE' | 'CARDIO';
    stopThreshold: number;
    stopMsg: string;
    modifyMsg: string;
  }>
> = {
  LOWER_BACK: [
    {
      pattern: 'LEGS',
      stopThreshold: 6,
      stopMsg: 'Stop axial spinal loading (barbell squats, heavy deadlifts, RDLs).',
      modifyMsg: 'Modify to chest-supported or light single-leg isolation avoiding spinal shear.',
    },
    {
      pattern: 'CORE',
      stopThreshold: 7,
      stopMsg: 'Stop weighted flexion/extension drills.',
      modifyMsg: 'Use gentle neutral-spine dead bugs only if zero pain is felt.',
    },
    {
      pattern: 'CARDIO',
      stopThreshold: 7,
      stopMsg: 'Stop high-impact running or rowing.',
      modifyMsg: 'Switch to gentle upright walking or recumbent cycling.',
    },
  ],
  KNEE: [
    {
      pattern: 'LEGS',
      stopThreshold: 6,
      stopMsg: 'Stop deep knee-flexion squats, lunges, and leg extensions.',
      modifyMsg: 'Limit knee flexion angle cleanly and prioritize hip-dominant isometric holds if pain-free.',
    },
    {
      pattern: 'CARDIO',
      stopThreshold: 6,
      stopMsg: 'Stop running, jumping, and stair climbing.',
      modifyMsg: 'Use upper-body ergometer or pain-free low-resistance cycling.',
    },
  ],
  SHOULDER: [
    {
      pattern: 'PUSH',
      stopThreshold: 6,
      stopMsg: 'Stop overhead pressing, bench pressing, and parallel dips.',
      modifyMsg: 'Use neutral-grip, reduced-ROM dumbbell pressing at light loads only if completely pain-free.',
    },
    {
      pattern: 'PULL',
      stopThreshold: 7,
      stopMsg: 'Stop wide-grip overhead pulldowns and hanging lifts.',
      modifyMsg: 'Prefer controlled neutral-grip horizontal rows keeping scapulae smooth.',
    },
  ],
  ELBOW: [
    {
      pattern: 'PUSH',
      stopThreshold: 7,
      stopMsg: 'Stop triceps extensions and heavy pressing lockouts.',
      modifyMsg: 'Reduce elbow flexion tension and shorten load exposure.',
    },
    {
      pattern: 'PULL',
      stopThreshold: 7,
      stopMsg: 'Stop heavy biceps curls and pronated pull-ups.',
      modifyMsg: 'Use neutral grips and light controlled tempo.',
    },
  ],
  WRIST: [
    {
      pattern: 'PUSH',
      stopThreshold: 7,
      stopMsg: 'Stop floor push-ups and barbell pressing extensions.',
      modifyMsg: 'Use neutral-wrist dumbbell handles or machines with wrist wraps.',
    },
    {
      pattern: 'PULL',
      stopThreshold: 7,
      stopMsg: 'Stop heavy unsupported bar hangs.',
      modifyMsg: 'Use lifting straps or light neutral grips.',
    },
  ],
  HIP: [
    {
      pattern: 'LEGS',
      stopThreshold: 6,
      stopMsg: 'Stop heavy squats, lunges, and deep hip hinges.',
      modifyMsg: 'Restrict depth and avoid painful end-range rotation.',
    },
    {
      pattern: 'CARDIO',
      stopThreshold: 6,
      stopMsg: 'Stop sprinting and lateral agility drills.',
      modifyMsg: 'Gentle pain-free walking only.',
    },
  ],
  ANKLE: [
    {
      pattern: 'LEGS',
      stopThreshold: 6,
      stopMsg: 'Stop standing calf raises, lunges, and loaded ankle dorsiflexion.',
      modifyMsg: 'Seated machine movements without ankle load only if pain-free.',
    },
    {
      pattern: 'CARDIO',
      stopThreshold: 6,
      stopMsg: 'Stop running, jumping jacks, and impact drills.',
      modifyMsg: 'Non-weight-bearing cycling or upper-body conditioning only.',
    },
  ],
  NECK: [
    {
      pattern: 'PUSH',
      stopThreshold: 6,
      stopMsg: 'Stop heavy overhead pressing and shrugs.',
      modifyMsg: 'Prefer supported machine pressing keeping cervical spine neutral.',
    },
    {
      pattern: 'PULL',
      stopThreshold: 7,
      stopMsg: 'Stop behind-the-neck pulldowns and heavy upper-trap loads.',
      modifyMsg: 'Use light chest-supported rows.',
    },
  ],
};

function normalizePainRegion(raw: string): string {
  const upper = raw.trim().toUpperCase().replaceAll(' ', '_');
  if (upper.includes('KNEE')) return 'KNEE';
  if (upper.includes('SHOULDER')) return 'SHOULDER';
  if (upper.includes('LOWER_BACK') || upper.includes('LUMBAR')) return 'LOWER_BACK';
  if (upper.includes('ELBOW')) return 'ELBOW';
  if (upper.includes('WRIST')) return 'WRIST';
  if (upper.includes('HIP')) return 'HIP';
  if (upper.includes('ANKLE') || upper.includes('FOOT')) return 'ANKLE';
  if (upper.includes('NECK') || upper.includes('UPPER_BACK')) return 'NECK';
  return upper;
}

export function evaluateRecoveryAndInjuryTriage(
  input: EvaluateRecoveryInput,
): RecoveryTriageResult {
  const targetSleep =
    typeof input.sleepTargetHours === 'number' && input.sleepTargetHours > 0
      ? input.sleepTargetHours
      : 7.5;

  const sleepRatio = Math.min(1.15, Math.max(0, input.sleepHours / targetSleep));
  const sleepQualityNorm = (input.sleepQuality - 1) / 4; // 0..1
  const sleepPts = sleepRatio * 20 + sleepQualityNorm * 15; // max ~38 -> capped below

  const energyPts = ((input.energyScore - 1) / 4) * 25;
  const sorenessPts = ((5 - input.sorenessScore) / 4) * 20;
  const stressPts = ((5 - input.stressScore) / 4) * 20;

  const areas = (input.painAreas ?? []).map((a) => a.trim()).filter(Boolean);
  const severity = areas.length > 0 ? (input.painSeverity ?? 4) : 0;
  const sharp = Boolean(input.sharpPain && areas.length > 0);

  const painPenalty =
    areas.length > 0 ? Math.min(40, severity * 3.5 + (sharp ? 10 : 0)) : 0;

  const rawScore =
    Math.min(35, sleepPts) + energyPts + sorenessPts + stressPts - painPenalty;
  const readinessScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  const requiresMedicalAttention =
    areas.length > 0 && (severity >= 7 || sharp);

  let recommendation: ReadinessRecommendation;
  if (requiresMedicalAttention || readinessScore < 30) {
    recommendation = 'REST_DAY';
  } else if (severity >= 5 || readinessScore < 50) {
    recommendation = 'ACTIVE_RECOVERY';
  } else if (areas.length > 0 || readinessScore < 75) {
    recommendation = 'TRAIN_LIGHT';
  } else {
    recommendation = 'TRAIN_AS_PLANNED';
  }

  const patterns: Array<'PUSH' | 'PULL' | 'LEGS' | 'CORE' | 'CARDIO'> = [
    'PUSH',
    'PULL',
    'LEGS',
    'CORE',
    'CARDIO',
  ];

  const guidanceMap = new Map<
    'PUSH' | 'PULL' | 'LEGS' | 'CORE' | 'CARDIO',
    {
      action: MovementGuidanceAction;
      regions: Set<string>;
      messages: Set<string>;
    }
  >();

  for (const p of patterns) {
    guidanceMap.set(p, {
      action: 'PROCEED',
      regions: new Set<string>(),
      messages: new Set<string>(),
    });
  }

  if (areas.length > 0) {
    for (const rawArea of areas) {
      const canonical = normalizePainRegion(rawArea);
      const rules = REGION_TO_PATTERNS[canonical];
      if (!rules) {
        // Fallback conservative guidance on unmapped region
        for (const p of ['PUSH', 'PULL', 'LEGS'] as const) {
          const entry = guidanceMap.get(p)!;
          entry.regions.add(rawArea);
          if (severity >= 7 || sharp) {
            entry.action = 'STOP';
            entry.messages.add(
              'Sharp or high-severity discomfort reported; pause loaded movements involving this region and seek clinical evaluation.',
            );
          } else if (entry.action === 'PROCEED') {
            entry.action = 'MODIFY';
            entry.messages.add(
              'Reduce load and stop immediately if discomfort increases.',
            );
          }
        }
        continue;
      }

      for (const rule of rules) {
        const entry = guidanceMap.get(rule.pattern)!;
        entry.regions.add(rawArea);
        if (sharp || severity >= rule.stopThreshold) {
          entry.action = 'STOP';
          entry.messages.add(rule.stopMsg);
        } else if (entry.action !== 'STOP') {
          entry.action = 'MODIFY';
          entry.messages.add(rule.modifyMsg);
        }
      }
    }
  }

  const movementGuidance: MovementGuidanceEntry[] = patterns.map((p) => {
    const entry = guidanceMap.get(p)!;
    const defaultMsg =
      recommendation === 'REST_DAY'
        ? 'Focus on rest and gentle mobility today.'
        : recommendation === 'TRAIN_LIGHT'
          ? 'Keep RPE moderate (~6-7) based on overall readiness.'
          : 'Cleared for normal planned loading if warm-ups feel smooth.';
    return {
      movementPattern: p,
      action: entry.action,
      affectedRegions: Array.from(entry.regions),
      guidance:
        entry.messages.size > 0
          ? Array.from(entry.messages).join(' ')
          : defaultMsg,
    };
  });

  return {
    readinessScore,
    recommendation,
    requiresMedicalAttention,
    movementGuidance,
    disclaimer: RECOVERY_NON_CLINICAL_DISCLAIMER,
    isClinicalDiagnostic: false,
  };
}
