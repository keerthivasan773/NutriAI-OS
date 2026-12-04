import { evaluateRecoveryAndInjuryTriage } from './recovery-triage';

describe('RecoveryTriage Domain Engine', () => {
  it('classifies well-rested low-soreness input as TRAIN_AS_PLANNED with non-clinical disclaimer', () => {
    const out = evaluateRecoveryAndInjuryTriage({
      sleepHours: 8,
      sleepTargetHours: 7.5,
      sleepQuality: 5,
      sorenessScore: 1,
      stressScore: 1,
      energyScore: 5,
    });

    expect(out.readinessScore).toBeGreaterThanOrEqual(85);
    expect(out.recommendation).toBe('TRAIN_AS_PLANNED');
    expect(out.requiresMedicalAttention).toBe(false);
    expect(out.isClinicalDiagnostic).toBe(false);
    expect(out.disclaimer).toContain('not medical advice');
  });

  it('triggers REST_DAY, STOP guidance for affected pattern, and medical referral on sharp/severe pain', () => {
    const out = evaluateRecoveryAndInjuryTriage({
      sleepHours: 7,
      sleepTargetHours: 7.5,
      sleepQuality: 3,
      sorenessScore: 4,
      stressScore: 3,
      energyScore: 3,
      painAreas: ['SHOULDER'],
      painSeverity: 8,
      sharpPain: true,
    });

    expect(out.recommendation).toBe('REST_DAY');
    expect(out.requiresMedicalAttention).toBe(true);
    const pushRule = out.movementGuidance.find((m) => m.movementPattern === 'PUSH');
    expect(pushRule?.action).toBe('STOP');
    expect(out.disclaimer).toContain('Consult a qualified physician');
  });
});
