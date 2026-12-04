export interface WeightEntryInput {
  id: string;
  date: string; // YYYY-MM-DD
  loggedAt: string;
  weightKg: number;
  source: string;
  note: string | null;
}

export interface WeightTrendPoint extends WeightEntryInput {
  rolling7dAvgKg: number;
}

export interface WeightTrendAnalysis {
  count: number;
  hasSufficientTrendData: boolean;
  trendStatus: 'READY' | 'INSUFFICIENT_DATA';
  latestWeightKg: number | null;
  rolling7dAvgKg: number | null;
  previous7dAvgKg: number | null;
  weeklyRateKg: number | null;
  totalDeltaKg: number | null;
  message: string | null;
  series: WeightTrendPoint[];
}

export interface MeasurementSnapshot {
  id: string;
  measuredAt: Date;
  waistCm: number | null;
  chestCm: number | null;
  shouldersCm: number | null;
  armsCm: number | null;
  thighsCm: number | null;
  hipsCm: number | null;
  neckCm: number | null;
  estimatedBodyFatPct: number | null;
  estimationMethod: string | null;
  uncertaintyPct: number | null;
}

export interface MeasurementDeltas {
  waistCm: number | null;
  chestCm: number | null;
  shouldersCm: number | null;
  armsCm: number | null;
  thighsCm: number | null;
  hipsCm: number | null;
  neckCm: number | null;
  estimatedBodyFatPct: number | null;
}

const LB_PER_KG = 2.2046226218;
const CM_PER_INCH = 2.54;

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function convertInputWeightToKg(
  weight: number,
  weightUnit?: 'KG' | 'LB',
): number {
  if (weightUnit === 'LB') {
    return round2(weight / LB_PER_KG);
  }
  return round2(weight);
}

export function convertInputLengthToCm(
  length: number,
  lengthUnit?: 'CM' | 'IN',
): number {
  if (lengthUnit === 'IN') {
    return round2(length * CM_PER_INCH);
  }
  return round2(length);
}

function parseUtcDayMs(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function computeRollingWeightTrend(
  entriesDescOrAsc: WeightEntryInput[],
): WeightTrendAnalysis {
  if (entriesDescOrAsc.length === 0) {
    return {
      count: 0,
      hasSufficientTrendData: false,
      trendStatus: 'INSUFFICIENT_DATA',
      latestWeightKg: null,
      rolling7dAvgKg: null,
      previous7dAvgKg: null,
      weeklyRateKg: null,
      totalDeltaKg: null,
      message:
        'Log at least 2 weigh-ins across different days to view your 7-day trend delta.',
      series: [],
    };
  }

  const sorted = [...entriesDescOrAsc].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const dayMsList = sorted.map((e) => parseUtcDayMs(e.date));
  const sixDaysMs = 6 * 24 * 60 * 60 * 1000;

  const series: WeightTrendPoint[] = sorted.map((entry, idx) => {
    const currMs = dayMsList[idx];
    const windowEntries = sorted.filter(
      (_, j) => dayMsList[j] <= currMs && dayMsList[j] >= currMs - sixDaysMs,
    );
    const avg =
      windowEntries.reduce((acc, w) => acc + w.weightKg, 0) /
      windowEntries.length;
    return {
      ...entry,
      rolling7dAvgKg: round2(avg),
    };
  });

  const latest = series[series.length - 1];
  const earliest = series[0];

  if (series.length < 2) {
    return {
      count: series.length,
      hasSufficientTrendData: false,
      trendStatus: 'INSUFFICIENT_DATA',
      latestWeightKg: latest.weightKg,
      rolling7dAvgKg: latest.rolling7dAvgKg,
      previous7dAvgKg: null,
      weeklyRateKg: null,
      totalDeltaKg: null,
      message:
        'Log at least 2 weigh-ins across different days to view your 7-day trend delta.',
      series,
    };
  }

  const totalDeltaKg = round2(latest.weightKg - earliest.weightKg);

  // Compute previous 7-day window ending 7 days before latest (or earlier available baseline)
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
  const latestMs = dayMsList[dayMsList.length - 1];
  const prevWindowEntries = series.filter(
    (_, j) =>
      dayMsList[j] <= latestMs - sevenDaysMs &&
      dayMsList[j] >= latestMs - fourteenDaysMs,
  );
  const previous7dAvgKg =
    prevWindowEntries.length > 0
      ? round2(
          prevWindowEntries.reduce((acc, e) => acc + e.weightKg, 0) /
            prevWindowEntries.length,
        )
      : earliest.weightKg;

  // OLS slope (kg/day -> kg/week)
  const firstMs = dayMsList[0];
  const xs = dayMsList.map((ms) => (ms - firstMs) / (24 * 60 * 60 * 1000));
  const ys = series.map((s) => s.weightKg);
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;

  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i += 1) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) * (xs[i] - meanX);
  }
  const weeklyRateKg = den > 0 ? round2((num / den) * 7) : 0;

  return {
    count: series.length,
    hasSufficientTrendData: true,
    trendStatus: 'READY',
    latestWeightKg: latest.weightKg,
    rolling7dAvgKg: latest.rolling7dAvgKg,
    previous7dAvgKg,
    weeklyRateKg,
    totalDeltaKg,
    message: null,
    series,
  };
}

function diffOrNull(a: number | null, b: number | null): number | null {
  if (a === null || b === null) return null;
  return round2(a - b);
}

export function computeMeasurementDeltaPair(
  latest: MeasurementSnapshot | null,
  baselineOrPrev: MeasurementSnapshot | null,
): MeasurementDeltas | null {
  if (!latest || !baselineOrPrev || latest.id === baselineOrPrev.id) {
    return null;
  }
  return {
    waistCm: diffOrNull(latest.waistCm, baselineOrPrev.waistCm),
    chestCm: diffOrNull(latest.chestCm, baselineOrPrev.chestCm),
    shouldersCm: diffOrNull(latest.shouldersCm, baselineOrPrev.shouldersCm),
    armsCm: diffOrNull(latest.armsCm, baselineOrPrev.armsCm),
    thighsCm: diffOrNull(latest.thighsCm, baselineOrPrev.thighsCm),
    hipsCm: diffOrNull(latest.hipsCm, baselineOrPrev.hipsCm),
    neckCm: diffOrNull(latest.neckCm, baselineOrPrev.neckCm),
    estimatedBodyFatPct: diffOrNull(
      latest.estimatedBodyFatPct,
      baselineOrPrev.estimatedBodyFatPct,
    ),
  };
}
