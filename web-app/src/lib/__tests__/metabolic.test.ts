import { describe, expect, it } from 'vitest';
import { OnboardingPayloadSchema } from '@/lib/contracts/api';
import {
  calculateMetabolicPreview,
  calculateNavyBodyFatPct,
  cmToIn,
  formatWeeklyRate,
  formatWeightValue,
  inToCm,
  kgToLb,
  lbToKg,
} from '@/lib/metabolic';

describe('Unit conversions', () => {
  it('converts between kg and lb accurately', () => {
    expect(kgToLb(75)).toBe(165.3);
    expect(lbToKg(165.35)).toBeCloseTo(75.0, 1);
    expect(formatWeightValue(80, 'kg')).toBe('80.0 kg');
    expect(formatWeightValue(80, 'lb')).toBe('176.4 lb');
  });

  it('converts between cm and inches accurately', () => {
    expect(cmToIn(175)).toBe(68.9);
    expect(inToCm(68.9)).toBeCloseTo(175.0, 0);
  });

  it('formats weekly rate in kg/wk and lb/wk', () => {
    expect(formatWeeklyRate(-0.5, 'kg')).toBe('-0.50 kg/wk');
    expect(formatWeeklyRate(-0.5, 'lb')).toBe('-1.10 lb/wk');
    expect(formatWeeklyRate(0.25, 'kg')).toBe('+0.25 kg/wk');
  });
});

describe('OnboardingPayloadSchema validation', () => {
  const validPayload = {
    age: 28,
    sex: 'MALE' as const,
    heightCm: 175,
    currentWeightKg: 82,
    targetWeightKg: 75,
    activityLevel: 'MODERATELY_ACTIVE' as const,
    experienceLevel: 'INTERMEDIATE' as const,
    trainingEnvironment: 'GYM' as const,
    availableEquipment: ['FULL_GYM'],
    dietaryPreferences: ['HIGH_PROTEIN'],
    allergies: ['PEANUTS'],
    regionalCuisine: 'PAN_INDIAN',
    sleepTargetHours: 7.5,
    wakeTime: '07:00',
    bedTime: '23:00',
    weightUnit: 'KG' as const,
    lengthUnit: 'CM' as const,
    goalType: 'FAT_LOSS' as const,
    targetRateKgPerWeek: -0.5,
  };

  it('accepts valid onboarding payload', () => {
    const parsed = OnboardingPayloadSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
  });

  it('rejects age below 13 and invalid HH:mm times', () => {
    expect(
      OnboardingPayloadSchema.safeParse({ ...validPayload, age: 12 }).success,
    ).toBe(false);
    expect(
      OnboardingPayloadSchema.safeParse({ ...validPayload, wakeTime: '25:99' })
        .success,
    ).toBe(false);
  });

  it('requires waist and neck when NAVY_TAPE is chosen without explicit body fat %', () => {
    const missingTape = OnboardingPayloadSchema.safeParse({
      ...validPayload,
      estimationMethod: 'NAVY_TAPE',
    });
    expect(missingTape.success).toBe(false);

    const withTape = OnboardingPayloadSchema.safeParse({
      ...validPayload,
      estimationMethod: 'NAVY_TAPE',
      waistCm: 84,
      neckCm: 38,
    });
    expect(withTape.success).toBe(true);
  });

  it('rejects out-of-range goal rates and non-whitelisted privilege fields', () => {
    expect(
      OnboardingPayloadSchema.safeParse({
        ...validPayload,
        goalType: 'FAT_LOSS',
        targetRateKgPerWeek: -1.8,
      }).success,
    ).toBe(false);

    expect(
      OnboardingPayloadSchema.safeParse({
        ...validPayload,
        role: 'ADMIN',
      }).success,
    ).toBe(false);
  });
});

describe('calculateMetabolicPreview', () => {
  it('computes Mifflin-St Jeor TDEE and macros for male fat loss', () => {
    const result = calculateMetabolicPreview({
      age: 28,
      sex: 'MALE',
      heightCm: 175,
      currentWeightKg: 82,
      activityLevel: 'MODERATELY_ACTIVE',
      goalType: 'FAT_LOSS',
      targetRateKgPerWeek: -0.5,
    });

    // BMR = 820 + 1093.75 - 140 + 5 = 1778.75 -> 1779
    expect(result.bmrKcal).toBe(1779);
    // TDEE = 1779 * 1.55 = 2757.45 -> 2757
    expect(result.tdeeKcal).toBe(2757);
    // -0.5 kg/wk => -550 kcal => 2207
    expect(result.targetCalories).toBe(2207);
    expect(result.safetyFloorApplied).toBe(false);
    expect(result.bmrAssumption).toBe('MALE_OFFSET');
    expect(result.projectedMilestones).toHaveLength(3);
    expect(result.projectedMilestones[0]).toMatchObject({
      week: 4,
      projectedWeightKg: 80,
      isEstimate: true,
    });
  });

  it('applies neutral midpoint and ±12% uncertainty when sex is unspecified', () => {
    const result = calculateMetabolicPreview({
      age: 30,
      sex: null,
      heightCm: 170,
      currentWeightKg: 70,
      activityLevel: 'LIGHTLY_ACTIVE',
      goalType: 'RECOMP',
      targetRateKgPerWeek: 0,
    });

    expect(result.bmrAssumption).toBe('NEUTRAL_MIDPOINT');
    expect(result.uncertaintyPct).toBe(12);
  });

  it('enforces safe caloric floors and minor advisory', () => {
    const femaleClamped = calculateMetabolicPreview({
      age: 26,
      sex: 'FEMALE',
      heightCm: 155,
      currentWeightKg: 50,
      activityLevel: 'SEDENTARY',
      goalType: 'FAT_LOSS',
      targetRateKgPerWeek: -1.0,
    });

    expect(femaleClamped.targetCalories).toBe(1200);
    expect(femaleClamped.safetyFloorApplied).toBe(true);

    const minorClamped = calculateMetabolicPreview({
      age: 16,
      sex: 'FEMALE',
      heightCm: 155,
      currentWeightKg: 50,
      activityLevel: 'SEDENTARY',
      goalType: 'FAT_LOSS',
      targetRateKgPerWeek: -1.0,
    });

    expect(minorClamped.minorAdvisory).toBe(true);
    expect(minorClamped.targetCalories).toBe(1350);
    expect(minorClamped.safetyFloorApplied).toBe(true);
  });

  it('calculates US Navy tape body fat percentage when valid circumferences are supplied', () => {
    const bf = calculateNavyBodyFatPct({
      sex: 'MALE',
      heightCm: 175,
      waistCm: 84,
      neckCm: 38,
    });
    expect(bf).not.toBeNull();
    expect(bf!).toBeGreaterThan(10);
    expect(bf!).toBeLessThan(25);
  });
});
