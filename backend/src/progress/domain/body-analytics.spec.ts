import {
  computeMeasurementDeltaPair,
  computeRollingWeightTrend,
  convertInputLengthToCm,
  convertInputWeightToKg,
} from './body-analytics';

describe('BodyAnalytics Domain Engine', () => {
  it('returns INSUFFICIENT_DATA when fewer than 2 weight entries exist', () => {
    const single = computeRollingWeightTrend([
      {
        id: 'w1',
        date: '2026-12-01',
        loggedAt: '2026-12-01T07:00:00Z',
        weightKg: 80.0,
        source: 'MANUAL',
        note: null,
      },
    ]);
    expect(single.hasSufficientTrendData).toBe(false);
    expect(single.trendStatus).toBe('INSUFFICIENT_DATA');
    expect(single.weeklyRateKg).toBeNull();
    expect(single.totalDeltaKg).toBeNull();
  });

  it('computes rolling 7-day average and weekly loss rate for >= 2 weight entries', () => {
    const res = computeRollingWeightTrend([
      {
        id: 'w1',
        date: '2026-11-25',
        loggedAt: '2026-11-25T07:00:00Z',
        weightKg: 81.0,
        source: 'MANUAL',
        note: null,
      },
      {
        id: 'w2',
        date: '2026-12-02',
        loggedAt: '2026-12-02T07:00:00Z',
        weightKg: 80.0,
        source: 'MANUAL',
        note: null,
      },
    ]);

    expect(res.hasSufficientTrendData).toBe(true);
    expect(res.trendStatus).toBe('READY');
    expect(res.totalDeltaKg).toBe(-1);
    expect(res.weeklyRateKg).toBe(-1);
    expect(res.rolling7dAvgKg).toBe(80);
  });

  it('converts LB/IN inputs cleanly to canonical KG/CM and computes measurement deltas', () => {
    expect(convertInputWeightToKg(176.4, 'LB')).toBe(80.01);
    expect(convertInputLengthToCm(35, 'IN')).toBe(88.9);

    const delta = computeMeasurementDeltaPair(
      {
        id: 'm2',
        measuredAt: new Date('2026-12-02T00:00:00Z'),
        waistCm: 84,
        chestCm: 102,
        shouldersCm: null,
        armsCm: null,
        thighsCm: null,
        hipsCm: null,
        neckCm: 38,
        estimatedBodyFatPct: 14.5,
        estimationMethod: 'NAVY_TAPE',
        uncertaintyPct: 3.5,
      },
      {
        id: 'm1',
        measuredAt: new Date('2026-11-18T00:00:00Z'),
        waistCm: 86.5,
        chestCm: 101,
        shouldersCm: null,
        armsCm: null,
        thighsCm: null,
        hipsCm: null,
        neckCm: 38,
        estimatedBodyFatPct: 16.0,
        estimationMethod: 'NAVY_TAPE',
        uncertaintyPct: 3.5,
      },
    );

    expect(delta?.waistCm).toBe(-2.5);
    expect(delta?.chestCm).toBe(1);
    expect(delta?.estimatedBodyFatPct).toBe(-1.5);
  });
});
