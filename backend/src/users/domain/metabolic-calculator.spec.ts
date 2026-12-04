import { BadRequestException } from '@nestjs/common';
import {
  ActivityLevel,
  BiologicalSex,
  BodyFatEstimationMethod,
  TransformationGoalType,
} from '@prisma/client';
import { MetabolicCalculator } from './metabolic-calculator';

describe('MetabolicCalculator', () => {
  describe('BMR & TDEE calculation', () => {
    it('computes Mifflin-St Jeor BMR and TDEE for MALE with 10% uncertainty', () => {
      const result = MetabolicCalculator.calculate({
        age: 28,
        sex: BiologicalSex.MALE,
        heightCm: 175,
        currentWeightKg: 82,
        targetWeightKg: 75,
        activityLevel: ActivityLevel.MODERATELY_ACTIVE,
        goalType: TransformationGoalType.FAT_LOSS,
        targetRateKgPerWeek: -0.5,
      });

      expect(result.bmrKcal).toBe(1779);
      expect(result.tdeeKcal).toBe(Math.round(1779 * 1.55));
      expect(result.bmrAssumption).toBe('MALE_FORMULA');
      expect(result.uncertaintyPct).toBe(10);
      expect(result.safetyFloorApplied).toBe(false);
      expect(result.targetCalories).toBe(result.tdeeKcal - 550);
      expect(result.minorAdvisory).toBe(false);
      expect(result.projectedMilestones).toHaveLength(4);
      expect(result.projectedMilestones.every((m) => m.isEstimate === true)).toBe(true);
    });

    it('computes Mifflin-St Jeor BMR for FEMALE', () => {
      const result = MetabolicCalculator.calculate({
        age: 30,
        sex: BiologicalSex.FEMALE,
        heightCm: 165,
        currentWeightKg: 65,
        targetWeightKg: 60,
        activityLevel: ActivityLevel.LIGHTLY_ACTIVE,
        goalType: TransformationGoalType.FAT_LOSS,
        targetRateKgPerWeek: -0.5,
      });

      expect(result.bmrKcal).toBe(1370);
      expect(result.bmrAssumption).toBe('FEMALE_FORMULA');
      expect(result.uncertaintyPct).toBe(10);
      expect(result.safetyFloorKcal).toBe(1200);
    });

    it.each([BiologicalSex.OTHER, BiologicalSex.PREFER_NOT_TO_SAY, null])(
      'uses neutral midpoint (-78) and 12% uncertainty when sex is %s',
      (sex) => {
        const result = MetabolicCalculator.calculate({
          age: 25,
          sex,
          heightCm: 170,
          currentWeightKg: 70,
          targetWeightKg: 70,
          activityLevel: ActivityLevel.SEDENTARY,
          goalType: TransformationGoalType.RECOMP,
        });

        expect(result.bmrKcal).toBe(1560);
        expect(result.bmrAssumption).toBe('NEUTRAL_MIDPOINT');
        expect(result.uncertaintyPct).toBe(12);
        expect(result.safetyFloorKcal).toBe(1350);
      },
    );

    it('supports all activity multipliers from SEDENTARY to EXTRA_ACTIVE', () => {
      const base = {
        age: 30,
        sex: BiologicalSex.MALE,
        heightCm: 180,
        currentWeightKg: 80,
        targetWeightKg: 80,
        goalType: TransformationGoalType.GENERAL_FITNESS,
      };
      const bmr = 1780;

      expect(
        MetabolicCalculator.calculate({ ...base, activityLevel: ActivityLevel.SEDENTARY }).tdeeKcal,
      ).toBe(Math.round(bmr * 1.2));
      expect(
        MetabolicCalculator.calculate({ ...base, activityLevel: ActivityLevel.LIGHTLY_ACTIVE }).tdeeKcal,
      ).toBe(Math.round(bmr * 1.375));
      expect(
        MetabolicCalculator.calculate({ ...base, activityLevel: ActivityLevel.MODERATELY_ACTIVE }).tdeeKcal,
      ).toBe(Math.round(bmr * 1.55));
      expect(
        MetabolicCalculator.calculate({ ...base, activityLevel: ActivityLevel.VERY_ACTIVE }).tdeeKcal,
      ).toBe(Math.round(bmr * 1.725));
      expect(
        MetabolicCalculator.calculate({ ...base, activityLevel: ActivityLevel.EXTRA_ACTIVE }).tdeeKcal,
      ).toBe(Math.round(bmr * 1.9));
    });
  });

  describe('Safety floors & rate validation', () => {
    it('clamps aggressive deficit to MALE 1500 kcal floor and sets safetyFloorApplied', () => {
      const result = MetabolicCalculator.calculate({
        age: 40,
        sex: BiologicalSex.MALE,
        heightCm: 170,
        currentWeightKg: 65,
        targetWeightKg: 60,
        activityLevel: ActivityLevel.SEDENTARY,
        goalType: TransformationGoalType.FAT_LOSS,
        targetRateKgPerWeek: -1.0,
      });

      expect(result.targetCalories).toBe(1500);
      expect(result.safetyFloorApplied).toBe(true);
      expect(result.targetCarbsG).toBeGreaterThanOrEqual(50);
    });

    it('clamps aggressive deficit to FEMALE 1200 kcal floor', () => {
      const result = MetabolicCalculator.calculate({
        age: 35,
        sex: BiologicalSex.FEMALE,
        heightCm: 155,
        currentWeightKg: 52,
        targetWeightKg: 48,
        activityLevel: ActivityLevel.SEDENTARY,
        goalType: TransformationGoalType.FAT_LOSS,
        targetRateKgPerWeek: -1.0,
      });

      expect(result.targetCalories).toBe(1200);
      expect(result.safetyFloorApplied).toBe(true);
      expect(result.targetCarbsG).toBeGreaterThanOrEqual(50);
    });

    it('flags minorAdvisory and enforces >= 1350 kcal floor for minors', () => {
      const result = MetabolicCalculator.calculate({
        age: 16,
        sex: BiologicalSex.FEMALE,
        heightCm: 160,
        currentWeightKg: 55,
        targetWeightKg: 52,
        activityLevel: ActivityLevel.SEDENTARY,
        goalType: TransformationGoalType.FAT_LOSS,
        targetRateKgPerWeek: -0.8,
      });

      expect(result.minorAdvisory).toBe(true);
      expect(result.safetyFloorKcal).toBe(1350);
      expect(result.targetCalories).toBe(1350);
      expect(result.safetyFloorApplied).toBe(true);
    });

    it('rejects manual targetCaloriesOverride below safety floor', () => {
      expect(() =>
        MetabolicCalculator.calculate({
          age: 28,
          sex: BiologicalSex.MALE,
          heightCm: 175,
          currentWeightKg: 80,
          targetWeightKg: 75,
          activityLevel: ActivityLevel.MODERATELY_ACTIVE,
          goalType: TransformationGoalType.FAT_LOSS,
          targetCaloriesOverride: 1400,
        }),
      ).toThrow(BadRequestException);
    });

    it('rejects out-of-range targetRateKgPerWeek for goalType', () => {
      expect(() =>
        MetabolicCalculator.calculate({
          age: 28,
          sex: BiologicalSex.MALE,
          heightCm: 175,
          currentWeightKg: 80,
          targetWeightKg: 75,
          activityLevel: ActivityLevel.MODERATELY_ACTIVE,
          goalType: TransformationGoalType.FAT_LOSS,
          targetRateKgPerWeek: -1.5,
        }),
      ).toThrow(BadRequestException);
    });
  });

  describe('US Navy Tape body fat estimation', () => {
    it('computes NAVY_TAPE body fat for MALE when estimatedBodyFatPct is omitted', () => {
      const bf = MetabolicCalculator.resolveBodyFatEstimate(BiologicalSex.MALE, 178, {
        estimationMethod: BodyFatEstimationMethod.NAVY_TAPE,
        waistCm: 86,
        neckCm: 38,
      });

      expect(bf).not.toBeNull();
      expect(bf!.estimatedBodyFatPct).toBeGreaterThan(10);
      expect(bf!.estimatedBodyFatPct).toBeLessThan(25);
      expect(bf!.uncertaintyPct).toBe(3.5);
      expect(bf!.disclaimer).toContain('±3.5% via NAVY_TAPE');
      expect(bf!.disclaimer).toContain('not a clinical DEXA measurement');
    });

    it('computes NAVY_TAPE body fat for FEMALE when hipsCm is provided', () => {
      const bf = MetabolicCalculator.resolveBodyFatEstimate(BiologicalSex.FEMALE, 165, {
        estimationMethod: BodyFatEstimationMethod.NAVY_TAPE,
        waistCm: 72,
        neckCm: 32,
        hipsCm: 96,
      });

      expect(bf).not.toBeNull();
      expect(bf!.estimatedBodyFatPct).toBeGreaterThan(15);
      expect(bf!.estimatedBodyFatPct).toBeLessThan(35);
      expect(bf!.uncertaintyPct).toBe(3.5);
    });

    it('throws BadRequestException when NAVY_TAPE lacks waistCm or neckCm', () => {
      expect(() =>
        MetabolicCalculator.resolveBodyFatEstimate(BiologicalSex.MALE, 175, {
          estimationMethod: BodyFatEstimationMethod.NAVY_TAPE,
          waistCm: 85,
        }),
      ).toThrow(BadRequestException);
    });

    it('throws BadRequestException when FEMALE NAVY_TAPE lacks hipsCm', () => {
      expect(() =>
        MetabolicCalculator.resolveBodyFatEstimate(BiologicalSex.FEMALE, 165, {
          estimationMethod: BodyFatEstimationMethod.NAVY_TAPE,
          waistCm: 72,
          neckCm: 32,
        }),
      ).toThrow(BadRequestException);
    });

    it('applies method-specific default uncertainty bands', () => {
      expect(
        MetabolicCalculator.resolveBodyFatEstimate(BiologicalSex.MALE, 175, {
          estimationMethod: BodyFatEstimationMethod.BIA,
          estimatedBodyFatPct: 18.2,
        })?.uncertaintyPct,
      ).toBe(4.0);

      expect(
        MetabolicCalculator.resolveBodyFatEstimate(BiologicalSex.MALE, 175, {
          estimationMethod: BodyFatEstimationMethod.CALIPER,
          estimatedBodyFatPct: 16.5,
        })?.uncertaintyPct,
      ).toBe(3.0);

      expect(
        MetabolicCalculator.resolveBodyFatEstimate(BiologicalSex.MALE, 175, {
          estimationMethod: BodyFatEstimationMethod.USER_ENTERED,
          estimatedBodyFatPct: 20.0,
        })?.uncertaintyPct,
      ).toBe(5.0);
    });
  });
});
