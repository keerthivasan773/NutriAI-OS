import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AiCoachTone,
  AuthProvider,
  LengthUnit,
  Prisma,
  ThemePreference,
  TransformationGoal,
  UserProfile,
  WeightUnit,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import {
  BodyMeasurementInputDto,
  CompleteOnboardingDto,
  DeleteMyAccountDto,
  UpdateGoalsDto,
  UpdateProfileDto,
} from './dto/users.dto';
import {
  BodyFatEstimateResult,
  MetabolicCalculationResult,
  MetabolicCalculator,
} from './domain/metabolic-calculator';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async create(data: {
    email: string;
    passwordHash?: string | null;
    googleId?: string | null;
    authProvider?: AuthProvider;
    name: string;
  }) {
    return this.prisma.user.create({
      data,
    });
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        planTier: true,
        authProvider: true,
        passwordHash: true,
        deletedAt: true,
        profile: true,
        bodyMeasurements: {
          orderBy: { measuredAt: 'desc' },
          take: 1,
        },
        transformationGoals: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!user || user.deletedAt !== null) {
      throw new UnauthorizedException('User account is unavailable');
    }

    const onboardingCompleted = Boolean(user.profile?.onboardingCompletedAt);
    const authProvider = user.authProvider ?? AuthProvider.LOCAL;
    const hasPassword =
      user.passwordHash !== undefined
        ? Boolean(user.passwordHash)
        : authProvider !== AuthProvider.GOOGLE;
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        planTier: user.planTier,
        authProvider,
        hasPassword,
        onboardingCompleted,
        onboardingCompletedAt: user.profile?.onboardingCompletedAt?.toISOString() ?? null,
      },
      profile: user.profile ?? null,
      latestMeasurement: user.bodyMeasurements[0] ?? null,
      activeGoal: user.transformationGoals[0] ?? null,
      onboardingCompleted,
    };
  }

  async completeOnboarding(userId: string, dto: CompleteOnboardingDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        planTier: true,
        deletedAt: true,
      },
    });

    if (!existingUser || existingUser.deletedAt !== null) {
      throw new UnauthorizedException('User account is unavailable');
    }

    const mergedMeasurements: BodyMeasurementInputDto | undefined =
      dto.bodyMeasurements ??
      (this.hasAnyFlatMeasurement(dto)
        ? {
            waistCm: dto.waistCm,
            chestCm: dto.chestCm,
            shouldersCm: dto.shouldersCm,
            armsCm: dto.armsCm,
            thighsCm: dto.thighsCm,
            hipsCm: dto.hipsCm,
            neckCm: dto.neckCm,
            estimatedBodyFatPct: dto.estimatedBodyFatPct,
            estimationMethod: dto.estimationMethod,
            uncertaintyPct: dto.uncertaintyPct,
          }
        : undefined);

    const bodyFatEstimate = MetabolicCalculator.resolveBodyFatEstimate(
      dto.sex ?? null,
      dto.heightCm,
      mergedMeasurements,
    );

    const calc = MetabolicCalculator.calculate({
      age: dto.age,
      sex: dto.sex ?? null,
      heightCm: dto.heightCm,
      currentWeightKg: dto.currentWeightKg,
      targetWeightKg: dto.targetWeightKg,
      activityLevel: dto.activityLevel,
      goalType: dto.goalType,
      targetRateKgPerWeek: dto.targetRateKgPerWeek,
    });

    const measuredInputs = {
      age: dto.age,
      sex: dto.sex ?? null,
      heightCm: dto.heightCm,
      currentWeightKg: dto.currentWeightKg,
      targetWeightKg: dto.targetWeightKg,
      activityLevel: dto.activityLevel,
      experienceLevel: dto.experienceLevel,
      trainingEnvironment: dto.trainingEnvironment,
    };

    const projectedMilestonesJson = {
      milestones: calc.projectedMilestones,
      checkpoints: calc.projectedMilestones,
      bmrEstimate: calc.bmrKcal,
      tdeeEstimate: calc.tdeeKcal,
      bmrAssumption: calc.bmrAssumption,
      minorAdvisory: calc.minorAdvisory,
      calculationMethod: calc.calculationMethod,
      uncertaintyKcalPct: calc.uncertaintyPct,
      paceVariancePct: 20,
      measuredInputs,
    } as unknown as Prisma.InputJsonValue;

    const now = new Date();
    const hasMeasurements = this.hasAnyMeasurementField(mergedMeasurements);

    const txResult = await this.prisma.$transaction(async (tx) => {
      const updatedUser = dto.name
        ? await tx.user.update({
            where: { id: userId },
            data: { name: dto.name },
            select: { id: true, email: true, name: true, role: true, planTier: true },
          })
        : existingUser;

      const existingProfile = await tx.userProfile.findUnique({
        where: { userId },
        select: { startingWeightKg: true, onboardingCompletedAt: true },
      });

      const sharedProfileData = {
        age: dto.age,
        sex: dto.sex ?? null,
        heightCm: dto.heightCm,
        currentWeightKg: dto.currentWeightKg,
        targetWeightKg: dto.targetWeightKg,
        activityLevel: dto.activityLevel,
        experienceLevel: dto.experienceLevel,
        trainingEnvironment: dto.trainingEnvironment,
        availableEquipment: dto.availableEquipment ?? [],
        dietaryPreferences: dto.dietaryPreferences ?? [],
        allergies: dto.allergies ?? [],
        regionalCuisine: dto.regionalCuisine ?? null,
        sleepTargetHours: dto.sleepTargetHours ?? null,
        wakeTime: dto.wakeTime ?? null,
        bedTime: dto.bedTime ?? null,
        weightUnit: dto.weightUnit ?? WeightUnit.KG,
        lengthUnit: dto.lengthUnit ?? LengthUnit.CM,
        themePreference: dto.themePreference ?? ThemePreference.DARK,
        aiCoachTone: dto.aiCoachTone ?? AiCoachTone.SUPPORTIVE,
        onboardingCompletedAt: existingProfile?.onboardingCompletedAt ?? now,
      };

      const profile = await tx.userProfile.upsert({
        where: { userId },
        create: {
          userId,
          startingWeightKg: dto.currentWeightKg,
          ...sharedProfileData,
        },
        update: {
          startingWeightKg: existingProfile?.startingWeightKg ?? dto.currentWeightKg,
          ...sharedProfileData,
        },
      });

      const latestMeasurement = hasMeasurements
        ? await tx.bodyMeasurement.create({
            data: this.buildMeasurementCreateData(
              userId,
              mergedMeasurements!,
              bodyFatEstimate,
            ),
          })
        : null;

      await tx.transformationGoal.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false },
      });

      const activeGoal = await tx.transformationGoal.create({
        data: {
          userId,
          goalType: dto.goalType,
          targetRateKgPerWeek: calc.targetRateKgPerWeek,
          bmrKcal: calc.bmrKcal,
          tdeeKcal: calc.tdeeKcal,
          targetCalories: calc.targetCalories,
          targetProteinG: calc.targetProteinG,
          targetCarbsG: calc.targetCarbsG,
          targetFatG: calc.targetFatG,
          targetFiberG: calc.targetFiberG,
          targetWaterMl: calc.targetWaterMl,
          calculationMethod: calc.calculationMethod,
          uncertaintyPct: calc.uncertaintyPct,
          safetyFloorApplied: calc.safetyFloorApplied,
          projectedMilestones: projectedMilestonesJson,
          isActive: true,
        },
      });

      const nutritionGoal = await tx.nutritionGoal.upsert({
        where: { userId },
        create: {
          userId,
          calories: calc.targetCalories,
          protein: calc.targetProteinG,
          carbohydrates: calc.targetCarbsG,
          fat: calc.targetFatG,
          fiber: calc.targetFiberG,
          sugar: 50,
          sodium: 2300,
          water: calc.targetWaterMl,
        },
        update: {
          calories: calc.targetCalories,
          protein: calc.targetProteinG,
          carbohydrates: calc.targetCarbsG,
          fat: calc.targetFatG,
          fiber: calc.targetFiberG,
          water: calc.targetWaterMl,
        },
      });

      return { updatedUser, profile, latestMeasurement, activeGoal, nutritionGoal };
    });

    const onboardingCompletedAt =
      txResult.profile.onboardingCompletedAt?.toISOString() ?? now.toISOString();

    return {
      user: {
        id: txResult.updatedUser.id,
        email: txResult.updatedUser.email,
        name: txResult.updatedUser.name,
        role: txResult.updatedUser.role,
        planTier: txResult.updatedUser.planTier,
        onboardingCompleted: true,
        onboardingCompletedAt,
      },
      profile: txResult.profile,
      measurement: txResult.latestMeasurement,
      latestMeasurement: txResult.latestMeasurement,
      activeGoal: txResult.activeGoal,
      nutritionGoal: txResult.nutritionGoal,
      metabolicSummary: this.extractMetabolicSummary(txResult.activeGoal),
      onboardingCompletedAt,
      assessment: this.buildAssessmentSummary(measuredInputs, calc, bodyFatEstimate),
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        planTier: true,
        deletedAt: true,
      },
    });

    if (!existingUser || existingUser.deletedAt !== null) {
      throw new UnauthorizedException('User account is unavailable');
    }

    const txResult = await this.prisma.$transaction(async (tx) => {
      const updatedUser = dto.name
        ? await tx.user.update({
            where: { id: userId },
            data: { name: dto.name },
            select: { id: true, email: true, name: true, role: true, planTier: true },
          })
        : existingUser;

      const profileUpdateData = this.pickProfileFields(dto);
      const profile = await tx.userProfile.upsert({
        where: { userId },
        create: {
          userId,
          startingWeightKg: dto.currentWeightKg ?? null,
          ...profileUpdateData,
        },
        update: profileUpdateData,
      });

      let latestMeasurement = null;
      if (this.hasAnyMeasurementField(dto.bodyMeasurements)) {
        const effectiveHeightCm = dto.heightCm ?? profile.heightCm;
        if (
          dto.bodyMeasurements?.estimationMethod === 'NAVY_TAPE' &&
          dto.bodyMeasurements.estimatedBodyFatPct === undefined &&
          !effectiveHeightCm
        ) {
          throw new BadRequestException(
            'heightCm is required on profile or request to compute NAVY_TAPE body fat',
          );
        }

        const bodyFatEstimate = MetabolicCalculator.resolveBodyFatEstimate(
          profile.sex,
          effectiveHeightCm ?? 170,
          dto.bodyMeasurements,
        );

        latestMeasurement = await tx.bodyMeasurement.create({
          data: this.buildMeasurementCreateData(userId, dto.bodyMeasurements!, bodyFatEstimate),
        });
      } else {
        latestMeasurement = await tx.bodyMeasurement.findFirst({
          where: { userId },
          orderBy: { measuredAt: 'desc' },
        });
      }

      let activeGoal = await tx.transformationGoal.findFirst({
        where: { userId, isActive: true },
        orderBy: { createdAt: 'desc' },
      });

      let nutritionGoal = null;
      if (dto.recalculateFromProfile) {
        const recalc = await this.recalculateAndPersistGoalsTx(tx, userId, profile, activeGoal);
        activeGoal = recalc.activeGoal;
        nutritionGoal = recalc.nutritionGoal;
      }

      return { updatedUser, profile, latestMeasurement, activeGoal, nutritionGoal };
    });

    const onboardingCompleted = Boolean(txResult.profile.onboardingCompletedAt);
    return {
      user: {
        id: txResult.updatedUser.id,
        email: txResult.updatedUser.email,
        name: txResult.updatedUser.name,
        role: txResult.updatedUser.role,
        planTier: txResult.updatedUser.planTier,
        onboardingCompleted,
        onboardingCompletedAt: txResult.profile.onboardingCompletedAt?.toISOString() ?? null,
      },
      profile: txResult.profile,
      latestMeasurement: txResult.latestMeasurement,
      activeGoal: txResult.activeGoal,
      onboardingCompleted,
      ...(txResult.nutritionGoal ? { nutritionGoal: txResult.nutritionGoal } : {}),
    };
  }

  async getGoals(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        deletedAt: true,
        nutritionGoal: true,
        transformationGoals: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!user || user.deletedAt !== null) {
      throw new UnauthorizedException('User account is unavailable');
    }

    const activeGoal = user.transformationGoals[0] ?? null;

    return {
      activeGoal,
      nutritionGoal: user.nutritionGoal ?? null,
      metabolicSummary: activeGoal ? this.extractMetabolicSummary(activeGoal) : null,
    };
  }

  async updateGoals(userId: string, dto: UpdateGoalsDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        deletedAt: true,
        profile: true,
        transformationGoals: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!user || user.deletedAt !== null) {
      throw new UnauthorizedException('User account is unavailable');
    }

    const profile = user.profile;
    if (
      !profile ||
      profile.age === null ||
      profile.heightCm === null ||
      profile.currentWeightKg === null ||
      profile.targetWeightKg === null ||
      profile.activityLevel === null
    ) {
      throw new BadRequestException(
        'Complete biometric profile (age, heightCm, currentWeightKg, targetWeightKg, activityLevel) before updating goals',
      );
    }

    const existingActive = user.transformationGoals[0] ?? null;
    const goalType = dto.goalType ?? existingActive?.goalType;
    if (!goalType) {
      throw new BadRequestException('goalType is required when no active transformation goal exists');
    }

    const goalTypeChanged = Boolean(dto.goalType && dto.goalType !== existingActive?.goalType);
    const shouldRecalculate = Boolean(dto.recalculateFromProfile ?? dto.recalculate);
    const targetRateKgPerWeek =
      dto.targetRateKgPerWeek !== undefined
        ? dto.targetRateKgPerWeek
        : goalTypeChanged
          ? undefined
          : existingActive?.targetRateKgPerWeek;

    const calc = MetabolicCalculator.calculate({
      age: profile.age,
      sex: profile.sex,
      heightCm: profile.heightCm,
      currentWeightKg: profile.currentWeightKg,
      targetWeightKg: profile.targetWeightKg,
      activityLevel: profile.activityLevel,
      goalType,
      targetRateKgPerWeek,
      targetCaloriesOverride: shouldRecalculate ? undefined : dto.targetCalories,
      targetProteinGOverride: shouldRecalculate ? undefined : dto.targetProteinG,
      targetCarbsGOverride: shouldRecalculate ? undefined : dto.targetCarbsG,
      targetFatGOverride: shouldRecalculate ? undefined : dto.targetFatG,
    });

    const targetWaterMl =
      !shouldRecalculate && dto.targetWaterMl !== undefined
        ? Math.round(dto.targetWaterMl)
        : calc.targetWaterMl;

    const projectedMilestonesJson = {
      milestones: calc.projectedMilestones,
      checkpoints: calc.projectedMilestones,
      bmrEstimate: calc.bmrKcal,
      tdeeEstimate: calc.tdeeKcal,
      bmrAssumption: calc.bmrAssumption,
      minorAdvisory: calc.minorAdvisory,
      calculationMethod: calc.calculationMethod,
      uncertaintyKcalPct: calc.uncertaintyPct,
      paceVariancePct: 20,
      measuredInputs: {
        age: profile.age,
        sex: profile.sex,
        heightCm: profile.heightCm,
        currentWeightKg: profile.currentWeightKg,
        targetWeightKg: profile.targetWeightKg,
        activityLevel: profile.activityLevel,
      },
    } as unknown as Prisma.InputJsonValue;

    const { activeGoal, nutritionGoal } = await this.prisma.$transaction(async (tx) => {
      await tx.transformationGoal.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false },
      });

      const createdGoal = await tx.transformationGoal.create({
        data: {
          userId,
          goalType,
          targetRateKgPerWeek: calc.targetRateKgPerWeek,
          bmrKcal: calc.bmrKcal,
          tdeeKcal: calc.tdeeKcal,
          targetCalories: calc.targetCalories,
          targetProteinG: calc.targetProteinG,
          targetCarbsG: calc.targetCarbsG,
          targetFatG: calc.targetFatG,
          targetFiberG: calc.targetFiberG,
          targetWaterMl,
          calculationMethod: calc.calculationMethod,
          uncertaintyPct: calc.uncertaintyPct,
          safetyFloorApplied: calc.safetyFloorApplied,
          projectedMilestones: projectedMilestonesJson,
          isActive: true,
        },
      });

      const upsertedNutritionGoal = await tx.nutritionGoal.upsert({
        where: { userId },
        create: {
          userId,
          calories: calc.targetCalories,
          protein: calc.targetProteinG,
          carbohydrates: calc.targetCarbsG,
          fat: calc.targetFatG,
          fiber: calc.targetFiberG,
          sugar: 50,
          sodium: 2300,
          water: targetWaterMl,
        },
        update: {
          calories: calc.targetCalories,
          protein: calc.targetProteinG,
          carbohydrates: calc.targetCarbsG,
          fat: calc.targetFatG,
          fiber: calc.targetFiberG,
          water: targetWaterMl,
        },
      });

      return { activeGoal: createdGoal, nutritionGoal: upsertedNutritionGoal };
    });

    return {
      activeGoal,
      nutritionGoal,
      metabolicSummary: this.extractMetabolicSummary(activeGoal),
    };
  }

  private async recalculateAndPersistGoalsTx(
    tx: Prisma.TransactionClient,
    userId: string,
    profile: UserProfile,
    existingActive: TransformationGoal | null,
  ) {
    if (
      profile.age === null ||
      profile.heightCm === null ||
      profile.currentWeightKg === null ||
      profile.targetWeightKg === null ||
      profile.activityLevel === null
    ) {
      throw new BadRequestException(
        'Cannot recalculate targets: biometric profile (age, heightCm, currentWeightKg, targetWeightKg, activityLevel) is incomplete',
      );
    }

    if (!existingActive) {
      throw new NotFoundException('No active transformation goal found to recalculate');
    }

    const calc = MetabolicCalculator.calculate({
      age: profile.age,
      sex: profile.sex,
      heightCm: profile.heightCm,
      currentWeightKg: profile.currentWeightKg,
      targetWeightKg: profile.targetWeightKg,
      activityLevel: profile.activityLevel,
      goalType: existingActive.goalType,
      targetRateKgPerWeek: existingActive.targetRateKgPerWeek,
    });

    const projectedMilestonesJson = {
      milestones: calc.projectedMilestones,
      checkpoints: calc.projectedMilestones,
      bmrEstimate: calc.bmrKcal,
      tdeeEstimate: calc.tdeeKcal,
      bmrAssumption: calc.bmrAssumption,
      minorAdvisory: calc.minorAdvisory,
      calculationMethod: calc.calculationMethod,
      uncertaintyKcalPct: calc.uncertaintyPct,
      paceVariancePct: 20,
      measuredInputs: {
        age: profile.age,
        sex: profile.sex,
        heightCm: profile.heightCm,
        currentWeightKg: profile.currentWeightKg,
        targetWeightKg: profile.targetWeightKg,
        activityLevel: profile.activityLevel,
      },
    } as unknown as Prisma.InputJsonValue;

    await tx.transformationGoal.updateMany({
      where: { userId, isActive: true },
      data: { isActive: false },
    });

    const activeGoal = await tx.transformationGoal.create({
      data: {
        userId,
        goalType: existingActive.goalType,
        targetRateKgPerWeek: calc.targetRateKgPerWeek,
        bmrKcal: calc.bmrKcal,
        tdeeKcal: calc.tdeeKcal,
        targetCalories: calc.targetCalories,
        targetProteinG: calc.targetProteinG,
        targetCarbsG: calc.targetCarbsG,
        targetFatG: calc.targetFatG,
        targetFiberG: calc.targetFiberG,
        targetWaterMl: calc.targetWaterMl,
        calculationMethod: calc.calculationMethod,
        uncertaintyPct: calc.uncertaintyPct,
        safetyFloorApplied: calc.safetyFloorApplied,
        projectedMilestones: projectedMilestonesJson,
        isActive: true,
      },
    });

    const nutritionGoal = await tx.nutritionGoal.upsert({
      where: { userId },
      create: {
        userId,
        calories: calc.targetCalories,
        protein: calc.targetProteinG,
        carbohydrates: calc.targetCarbsG,
        fat: calc.targetFatG,
        fiber: calc.targetFiberG,
        sugar: 50,
        sodium: 2300,
        water: calc.targetWaterMl,
      },
      update: {
        calories: calc.targetCalories,
        protein: calc.targetProteinG,
        carbohydrates: calc.targetCarbsG,
        fat: calc.targetFatG,
        fiber: calc.targetFiberG,
        water: calc.targetWaterMl,
      },
    });

    return { activeGoal, nutritionGoal };
  }

  private pickProfileFields(dto: UpdateProfileDto) {
    const data: Prisma.UserProfileUncheckedCreateWithoutUserInput = {};

    if (dto.age !== undefined) data.age = dto.age;
    if (dto.sex !== undefined) data.sex = dto.sex;
    if (dto.heightCm !== undefined) data.heightCm = dto.heightCm;
    if (dto.currentWeightKg !== undefined) data.currentWeightKg = dto.currentWeightKg;
    if (dto.targetWeightKg !== undefined) data.targetWeightKg = dto.targetWeightKg;
    if (dto.activityLevel !== undefined) data.activityLevel = dto.activityLevel;
    if (dto.experienceLevel !== undefined) data.experienceLevel = dto.experienceLevel;
    if (dto.trainingEnvironment !== undefined) data.trainingEnvironment = dto.trainingEnvironment;
    if (dto.availableEquipment !== undefined) data.availableEquipment = dto.availableEquipment;
    if (dto.dietaryPreferences !== undefined) data.dietaryPreferences = dto.dietaryPreferences;
    if (dto.allergies !== undefined) data.allergies = dto.allergies;
    if (dto.regionalCuisine !== undefined) data.regionalCuisine = dto.regionalCuisine;
    if (dto.sleepTargetHours !== undefined) data.sleepTargetHours = dto.sleepTargetHours;
    if (dto.wakeTime !== undefined) data.wakeTime = dto.wakeTime;
    if (dto.bedTime !== undefined) data.bedTime = dto.bedTime;
    if (dto.weightUnit !== undefined) data.weightUnit = dto.weightUnit;
    if (dto.lengthUnit !== undefined) data.lengthUnit = dto.lengthUnit;
    if (dto.themePreference !== undefined) data.themePreference = dto.themePreference;
    if (dto.aiCoachTone !== undefined) data.aiCoachTone = dto.aiCoachTone;

    return data;
  }

  private hasAnyFlatMeasurement(dto: CompleteOnboardingDto): boolean {
    return (
      dto.waistCm !== undefined ||
      dto.chestCm !== undefined ||
      dto.shouldersCm !== undefined ||
      dto.armsCm !== undefined ||
      dto.thighsCm !== undefined ||
      dto.hipsCm !== undefined ||
      dto.neckCm !== undefined ||
      dto.estimatedBodyFatPct !== undefined ||
      dto.estimationMethod !== undefined ||
      dto.uncertaintyPct !== undefined
    );
  }

  private hasAnyMeasurementField(measurements?: BodyMeasurementInputDto): boolean {
    if (!measurements) return false;
    return Object.values(measurements).some((v) => v !== undefined && v !== null);
  }

  private buildMeasurementCreateData(
    userId: string,
    m: BodyMeasurementInputDto,
    bf: BodyFatEstimateResult | null,
  ) {
    return {
      userId,
      waistCm: m.waistCm ?? null,
      chestCm: m.chestCm ?? null,
      shouldersCm: m.shouldersCm ?? null,
      armsCm: m.armsCm ?? null,
      thighsCm: m.thighsCm ?? null,
      hipsCm: m.hipsCm ?? null,
      neckCm: m.neckCm ?? null,
      estimatedBodyFatPct: bf ? bf.estimatedBodyFatPct : (m.estimatedBodyFatPct ?? null),
      estimationMethod: bf ? bf.estimationMethod : (m.estimationMethod ?? null),
      uncertaintyPct: bf ? bf.uncertaintyPct : (m.uncertaintyPct ?? null),
    };
  }

  private buildAssessmentSummary(
    measuredInputs: Record<string, unknown>,
    calc: MetabolicCalculationResult,
    bodyFatEstimate: BodyFatEstimateResult | null,
  ) {
    const disclaimers = [
      `TDEE and calorie targets are initial estimates (±${calc.uncertaintyPct}%) derived via Mifflin-St Jeor and self-reported activity level.`,
      'Projected weight milestones are estimates (±20% pace variance) and adjust as you log real intake and weight.',
    ];
    if (calc.safetyFloorApplied) {
      disclaimers.push(
        `Caloric target was clamped to the safe minimum floor of ${calc.safetyFloorKcal} kcal/day.`,
      );
    }
    if (calc.minorAdvisory) {
      disclaimers.push(
        'User age is under 18; conservative caloric floor applied. Consult a healthcare professional before aggressive weight change.',
      );
    }
    if (bodyFatEstimate) {
      disclaimers.push(bodyFatEstimate.disclaimer);
    }

    return {
      measuredInputs,
      calculatedEstimates: {
        bmrKcal: calc.bmrKcal,
        tdeeKcal: calc.tdeeKcal,
        targetCalories: calc.targetCalories,
        targetProteinG: calc.targetProteinG,
        targetCarbsG: calc.targetCarbsG,
        targetFatG: calc.targetFatG,
        targetFiberG: calc.targetFiberG,
        targetWaterMl: calc.targetWaterMl,
        uncertaintyPct: calc.uncertaintyPct,
        bmrAssumption: calc.bmrAssumption,
        safetyFloorApplied: calc.safetyFloorApplied,
        safetyFloorKcal: calc.safetyFloorKcal,
        minorAdvisory: calc.minorAdvisory,
        projectedMilestones: calc.projectedMilestones,
        bodyFatEstimate,
      },
      epistemicDisclaimers: disclaimers,
    };
  }

  private extractMetabolicSummary(goal: TransformationGoal) {
    const meta =
      goal.projectedMilestones && typeof goal.projectedMilestones === 'object'
        ? (goal.projectedMilestones as Record<string, unknown>)
        : {};

    return {
      bmrKcal: goal.bmrKcal,
      tdeeKcal: goal.tdeeKcal,
      targetCalories: goal.targetCalories,
      targetProteinG: goal.targetProteinG,
      targetCarbsG: goal.targetCarbsG,
      targetFatG: goal.targetFatG,
      targetFiberG: goal.targetFiberG,
      targetWaterMl: goal.targetWaterMl,
      calculationMethod: goal.calculationMethod,
      uncertaintyPct: goal.uncertaintyPct,
      safetyFloorApplied: goal.safetyFloorApplied,
      bmrAssumption:
        typeof meta.bmrAssumption === 'string' ? meta.bmrAssumption : undefined,
      minorAdvisory: Boolean(meta.minorAdvisory),
      checkpoints: Array.isArray(meta.checkpoints) ? meta.checkpoints : [],
    };
  }

  async exportMyData(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        planTier: true,
        deletedAt: true,
        createdAt: true,
      },
    });

    if (!user || user.deletedAt !== null) {
      throw new UnauthorizedException('User account is unavailable');
    }

    const [
      profile,
      nutritionGoal,
      transformationGoals,
      bodyMeasurements,
      meals,
      waterLogs,
      workouts,
      dailyActivity,
      cardioSessions,
      weightLogs,
      habits,
      sleepRecovery,
      notificationPreference,
      wearableConnections,
    ] = await Promise.all([
      this.prisma.userProfile.findUnique({ where: { userId } }),
      this.prisma.nutritionGoal.findUnique({ where: { userId } }),
      this.prisma.transformationGoal.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      this.prisma.bodyMeasurement.findMany({
        where: { userId },
        orderBy: { measuredAt: 'desc' },
        take: 100,
      }),
      this.prisma.meal.findMany({
        where: { userId },
        include: { foods: true },
        orderBy: { timestamp: 'desc' },
        take: 500,
      }),
      this.prisma.waterLog.findMany({
        where: { userId },
        orderBy: { timestamp: 'desc' },
        take: 500,
      }),
      this.prisma.workoutSession.findMany({
        where: { userId },
        include: { exercises: true },
        orderBy: { date: 'desc' },
        take: 250,
      }),
      this.prisma.dailyActivityLog.findMany({
        where: { userId },
        orderBy: { date: 'desc' },
        take: 365,
      }),
      this.prisma.cardioSession.findMany({
        where: { userId },
        orderBy: { startedAt: 'desc' },
        take: 250,
      }),
      this.prisma.weightLog.findMany({
        where: { userId },
        orderBy: { date: 'desc' },
        take: 365,
      }),
      this.prisma.habitLog.findMany({
        where: { userId },
        orderBy: { date: 'desc' },
        take: 500,
      }),
      this.prisma.sleepRecoveryLog.findMany({
        where: { userId },
        orderBy: { date: 'desc' },
        take: 365,
      }),
      this.prisma.notificationPreference.findUnique({ where: { userId } }),
      this.prisma.wearableConnection.findMany({
        where: { userId },
        select: {
          id: true,
          provider: true,
          status: true,
          deviceLabel: true,
          scopes: true,
          lastSyncedAt: true,
          lastSyncStatus: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      schemaVersion: 'nutriai-export-v1',
      exportedAt: new Date().toISOString(),
      account: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        planTier: user.planTier,
        createdAt: user.createdAt.toISOString(),
      },
      profile,
      nutritionGoal,
      transformationGoals,
      bodyMeasurements,
      meals,
      waterLogs,
      workouts,
      dailyActivity,
      cardioSessions,
      weightLogs,
      habits,
      sleepRecovery,
      notificationPreference,
      wearableConnections,
    };
  }

  async deleteMyAccount(userId: string, dto: DeleteMyAccountDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        passwordHash: true,
        authProvider: true,
        deletedAt: true,
      },
    });

    if (!user || user.deletedAt !== null) {
      throw new UnauthorizedException('User account is unavailable');
    }

    if (user.passwordHash !== null) {
      if (!dto.currentPassword || dto.currentPassword.length === 0) {
        throw new UnauthorizedException({
          code: 'INVALID_PASSWORD',
          message: 'Current password is required to delete this account',
        });
      }
      const passwordMatches = await bcrypt.compare(
        dto.currentPassword,
        user.passwordHash,
      );
      if (!passwordMatches) {
        throw new UnauthorizedException({
          code: 'INVALID_PASSWORD',
          message: 'Current password verification failed',
        });
      }
    } else if (dto.confirmText?.trim() !== 'DELETE') {
      throw new UnauthorizedException({
        code: 'CONFIRMATION_REQUIRED',
        message: "Type 'DELETE' to confirm permanent deletion of this Google account",
      });
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { deletedAt: now },
      });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.pushSubscription.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false, revokedAt: now },
      });
      await tx.wearableConnection.updateMany({
        where: { userId },
        data: { accessTokenEnc: null, status: 'DISCONNECTED' },
      });
    });

    return {
      deleted: true,
      deletedAt: now.toISOString(),
    };
  }
}
