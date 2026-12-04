import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import {
  ActivityLevel,
  BiologicalSex,
  BodyFatEstimationMethod,
  ExperienceLevel,
  PlanTier,
  TrainingEnvironment,
  TransformationGoalType,
  UserRole,
} from '@prisma/client';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersService', () => {
  let service: UsersService;
  let prismaMock: any;

  const baseUser = {
    id: 'user-1',
    email: 'alex@example.com',
    name: 'Alex',
    passwordHash: 'hashed-secret',
    role: UserRole.USER,
    planTier: PlanTier.FREE,
    deletedAt: null,
  };

  beforeEach(async () => {
    prismaMock = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      userProfile: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      bodyMeasurement: {
        create: jest.fn(),
        findFirst: jest.fn(),
      },
      transformationGoal: {
        updateMany: jest.fn(),
        create: jest.fn(),
        findFirst: jest.fn(),
      },
      nutritionGoal: {
        upsert: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(prismaMock)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('preserves findByEmail, create, and findById backward compatibility', async () => {
    prismaMock.user.findUnique.mockResolvedValue(baseUser);
    prismaMock.user.create.mockResolvedValue(baseUser);

    expect(await service.findByEmail('alex@example.com')).toEqual(baseUser);
    expect(
      await service.create({
        email: 'alex@example.com',
        passwordHash: 'hashed',
        name: 'Alex',
      }),
    ).toEqual(baseUser);
    expect(await service.findById('user-1')).toEqual(baseUser);
  });

  describe('getProfile', () => {
    it('returns user projection, profile, latestMeasurement, and activeGoal without passwordHash', async () => {
      const completedAt = new Date('2026-01-01T00:00:00.000Z');
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'alex@example.com',
        name: 'Alex',
        role: UserRole.USER,
        planTier: PlanTier.PRO,
        deletedAt: null,
        profile: { id: 'prof-1', userId: 'user-1', onboardingCompletedAt: completedAt },
        bodyMeasurements: [{ id: 'bm-1', waistCm: 84 }],
        transformationGoals: [{ id: 'goal-1', goalType: TransformationGoalType.FAT_LOSS, isActive: true }],
      });

      const res = await service.getProfile('user-1');

      expect(res.user).toEqual({
        id: 'user-1',
        email: 'alex@example.com',
        name: 'Alex',
        role: UserRole.USER,
        planTier: PlanTier.PRO,
        authProvider: 'LOCAL',
        hasPassword: true,
        onboardingCompleted: true,
        onboardingCompletedAt: completedAt.toISOString(),
      });
      expect((res.user as any).passwordHash).toBeUndefined();
      expect(res.latestMeasurement).toEqual({ id: 'bm-1', waistCm: 84 });
      expect(res.activeGoal).toEqual({
        id: 'goal-1',
        goalType: TransformationGoalType.FAT_LOSS,
        isActive: true,
      });
    });

    it('rejects soft-deleted user with UnauthorizedException', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...baseUser,
        deletedAt: new Date(),
      });

      await expect(service.getProfile('user-1')).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('completeOnboarding', () => {
    it('atomically upserts UserProfile, optional BodyMeasurement, active TransformationGoal, and NutritionGoal', async () => {
      prismaMock.user.findUnique.mockResolvedValue(baseUser);
      prismaMock.userProfile.findUnique.mockResolvedValue(null);
      prismaMock.userProfile.upsert.mockResolvedValue({
        id: 'prof-1',
        userId: 'user-1',
        age: 28,
        sex: BiologicalSex.MALE,
        heightCm: 175,
        startingWeightKg: 82,
        currentWeightKg: 82,
        targetWeightKg: 75,
        onboardingCompletedAt: new Date('2026-01-01T00:00:00.000Z'),
      });
      prismaMock.bodyMeasurement.create.mockResolvedValue({
        id: 'bm-1',
        waistCm: 86,
        neckCm: 38,
        estimationMethod: BodyFatEstimationMethod.NAVY_TAPE,
      });
      prismaMock.transformationGoal.updateMany.mockResolvedValue({ count: 0 });
      prismaMock.transformationGoal.create.mockImplementation(async ({ data }: any) => ({
        id: 'goal-1',
        ...data,
      }));
      prismaMock.nutritionGoal.upsert.mockImplementation(async ({ create }: any) => ({
        id: 'ng-1',
        ...create,
      }));

      const result = await service.completeOnboarding('user-1', {
        age: 28,
        sex: BiologicalSex.MALE,
        heightCm: 175,
        currentWeightKg: 82,
        targetWeightKg: 75,
        activityLevel: ActivityLevel.MODERATELY_ACTIVE,
        experienceLevel: ExperienceLevel.INTERMEDIATE,
        trainingEnvironment: TrainingEnvironment.GYM,
        goalType: TransformationGoalType.FAT_LOSS,
        targetRateKgPerWeek: -0.5,
        bodyMeasurements: {
          waistCm: 86,
          neckCm: 38,
          estimationMethod: BodyFatEstimationMethod.NAVY_TAPE,
        },
      });

      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
      expect(prismaMock.transformationGoal.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', isActive: true },
        data: { isActive: false },
      });
      expect(prismaMock.nutritionGoal.upsert).toHaveBeenCalledTimes(1);
      expect(result.user.onboardingCompleted).toBe(true);
      expect(result.assessment.measuredInputs.currentWeightKg).toBe(82);
      expect(result.assessment.calculatedEstimates.bodyFatEstimate?.uncertaintyPct).toBe(3.5);
    });
  });

  describe('updateProfile', () => {
    it('does not recalculate goals unless recalculateFromProfile is true', async () => {
      prismaMock.user.findUnique.mockResolvedValue(baseUser);
      prismaMock.userProfile.upsert.mockResolvedValue({
        id: 'prof-1',
        userId: 'user-1',
        age: 28,
        sex: BiologicalSex.MALE,
        heightCm: 175,
        currentWeightKg: 80,
        targetWeightKg: 75,
        activityLevel: ActivityLevel.MODERATELY_ACTIVE,
        onboardingCompletedAt: new Date(),
      });
      prismaMock.bodyMeasurement.findFirst.mockResolvedValue(null);
      prismaMock.transformationGoal.findFirst.mockResolvedValue({
        id: 'goal-1',
        goalType: TransformationGoalType.FAT_LOSS,
        targetRateKgPerWeek: -0.5,
        isActive: true,
      });

      await service.updateProfile('user-1', { currentWeightKg: 80 });

      expect(prismaMock.transformationGoal.create).not.toHaveBeenCalled();
      expect(prismaMock.nutritionGoal.upsert).not.toHaveBeenCalled();
    });

    it('recalculates TransformationGoal and NutritionGoal atomically when recalculateFromProfile is true', async () => {
      prismaMock.user.findUnique.mockResolvedValue(baseUser);
      prismaMock.userProfile.upsert.mockResolvedValue({
        id: 'prof-1',
        userId: 'user-1',
        age: 28,
        sex: BiologicalSex.MALE,
        heightCm: 175,
        currentWeightKg: 78,
        targetWeightKg: 75,
        activityLevel: ActivityLevel.MODERATELY_ACTIVE,
        onboardingCompletedAt: new Date(),
      });
      prismaMock.bodyMeasurement.findFirst.mockResolvedValue(null);
      prismaMock.transformationGoal.findFirst.mockResolvedValue({
        id: 'goal-1',
        goalType: TransformationGoalType.FAT_LOSS,
        targetRateKgPerWeek: -0.5,
        isActive: true,
      });
      prismaMock.transformationGoal.updateMany.mockResolvedValue({ count: 1 });
      prismaMock.transformationGoal.create.mockImplementation(async ({ data }: any) => ({
        id: 'goal-2',
        ...data,
      }));
      prismaMock.nutritionGoal.upsert.mockImplementation(async ({ create }: any) => ({
        id: 'ng-1',
        ...create,
      }));

      const res = await service.updateProfile('user-1', {
        currentWeightKg: 78,
        recalculateFromProfile: true,
      });

      expect(prismaMock.transformationGoal.create).toHaveBeenCalledTimes(1);
      expect(prismaMock.nutritionGoal.upsert).toHaveBeenCalledTimes(1);
      expect(res.activeGoal?.id).toBe('goal-2');
    });
  });

  describe('updateGoals', () => {
    it('rejects manual targetCalories below sex safety floor', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...baseUser,
        profile: {
          age: 28,
          sex: BiologicalSex.MALE,
          heightCm: 175,
          currentWeightKg: 80,
          targetWeightKg: 75,
          activityLevel: ActivityLevel.MODERATELY_ACTIVE,
        },
        transformationGoals: [
          {
            id: 'goal-1',
            goalType: TransformationGoalType.FAT_LOSS,
            targetRateKgPerWeek: -0.5,
          },
        ],
      });

      await expect(
        service.updateGoals('user-1', { targetCalories: 1400 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Phase 8 deleteMyAccount mixed auth rules', () => {
    it('rejects confirmText DELETE bypass when account has a passwordHash', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        passwordHash: 'bcrypt-hash',
        authProvider: 'LOCAL',
        deletedAt: null,
      });

      await expect(
        service.deleteMyAccount('user-1', { confirmText: 'DELETE' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('allows confirmText DELETE for passwordless Google accounts and revokes tokens', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-g-1',
        passwordHash: null,
        authProvider: 'GOOGLE',
        deletedAt: null,
      });
      prismaMock.refreshToken = { updateMany: jest.fn().mockResolvedValue({ count: 1 }) };
      prismaMock.pushSubscription = { updateMany: jest.fn().mockResolvedValue({ count: 0 }) };
      prismaMock.wearableConnection = { updateMany: jest.fn().mockResolvedValue({ count: 0 }) };

      const res = await service.deleteMyAccount('user-g-1', { confirmText: 'DELETE' });
      expect(res.deleted).toBe(true);
      expect(prismaMock.user.update).toHaveBeenCalled();
    });
  });
});
