import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BiologicalSex } from '@prisma/client';
import { NutritionService } from './nutrition.service';
import { PrismaService } from '../prisma/prisma.service';
import { MealType } from '../foods/domain/food.types';

describe('NutritionService', () => {
  let service: NutritionService;
  let prismaMock: any;

  const userId = '11111111-1111-4111-8111-111111111111';
  const mealId = '22222222-2222-4222-8222-222222222222';
  const catalogId = '33333333-3333-4333-8333-333333333333';

  beforeEach(async () => {
    prismaMock = {
      dailyNutrition: {
        findFirst: jest.fn(),
        upsert: jest.fn(),
      },
      nutritionGoal: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      meal: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      waterLog: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      foodCatalogItem: {
        count: jest.fn(),
      },
      userFoodPreference: {
        upsert: jest.fn(),
      },
      userProfile: {
        findUnique: jest.fn(),
      },
      transformationGoal: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(prismaMock)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NutritionService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<NutritionService>(NutritionService);
  });

  describe('date validation', () => {
    it.each(['', 'invalid-date', '2026-02-30'])(
      'throws BadRequestException for invalid date "%s"',
      async (badDate) => {
        await expect(service.getDailyNutrition(userId, badDate)).rejects.toThrow(
          BadRequestException,
        );
        await expect(service.getMeals(userId, badDate)).rejects.toThrow(
          BadRequestException,
        );
        await expect(service.getWater(userId, badDate)).rejects.toThrow(
          BadRequestException,
        );
      },
    );
  });

  describe('getDailyNutrition', () => {
    it('returns null micronutrients when 0 items measured and preserves Phase 1 keys + remaining', async () => {
      prismaMock.dailyNutrition.findFirst.mockResolvedValue({
        calories: 500,
        protein: 30,
        carbs: 60,
        fat: 15,
      });
      prismaMock.nutritionGoal.findUnique.mockResolvedValue({
        calories: 2000,
        protein: 150,
        carbohydrates: 220,
        fat: 65,
        fiber: 30,
        sugar: 50,
        sodium: 2300,
        water: 2500,
      });
      prismaMock.meal.findMany.mockResolvedValue([
        {
          id: mealId,
          type: MealType.BREAKFAST,
          timestamp: new Date('2026-08-12T08:00:00.000Z'),
          foods: [
            {
              id: 'f-1',
              name: 'Manual Oats',
              calories: 500,
              protein: 30,
              carbs: 60,
              fat: 15,
              fiber: null,
              sugar: null,
              sodium: null,
              catalogItemId: null,
              servingSize: 1,
              servingUnit: 'bowl',
            },
          ],
        },
      ]);
      prismaMock.waterLog.findMany.mockResolvedValue([
        { amount: 500, unit: 'ml', timestamp: new Date('2026-08-12T09:00:00.000Z') },
      ]);

      const res = await service.getDailyNutrition(userId, '2026-08-12');

      expect(res.summary).toMatchObject({
        totalCalories: 500,
        totalProtein: 30,
        totalCarbs: 60,
        totalFat: 15,
        totalFiber: null,
        totalSugar: null,
        totalSodium: null,
        totalWaterMl: 500,
        micronutrientCoverage: {
          measuredFiberItems: 0,
          measuredSugarItems: 0,
          measuredSodiumItems: 0,
          totalFoodItems: 1,
        },
      });
      expect(res.remaining).toMatchObject({
        calories: 1500,
        protein: 120,
        carbohydrates: 160,
        fat: 50,
        fiber: 30,
        water: 2000,
      });
      expect(res.meals[0].foods[0].carbohydrates).toBe(60);
    });
  });

  describe('logMeal & deleteMeal', () => {
    it('logs meal, updates UserFoodPreference and DailyNutrition inside $transaction', async () => {
      prismaMock.foodCatalogItem.count.mockResolvedValue(1);
      prismaMock.meal.create.mockResolvedValue({
        id: mealId,
        type: MealType.POST_WORKOUT,
        timestamp: new Date('2026-08-12T18:00:00.000Z'),
        foods: [
          {
            id: 'f-1',
            name: 'Whey Isolate',
            calories: 111,
            protein: 25.2,
            carbs: 1.2,
            fat: 0.5,
            fiber: 0.2,
            sugar: 0.6,
            sodium: 63,
            catalogItemId: catalogId,
            servingSize: 30,
            servingUnit: 'g',
          },
        ],
      });
      prismaMock.meal.findMany.mockResolvedValue([
        {
          id: mealId,
          type: MealType.POST_WORKOUT,
          timestamp: new Date('2026-08-12T18:00:00.000Z'),
          foods: [
            {
              id: 'f-1',
              name: 'Whey Isolate',
              calories: 111,
              protein: 25.2,
              carbs: 1.2,
              fat: 0.5,
              fiber: 0.2,
              sugar: 0.6,
              sodium: 63,
              catalogItemId: catalogId,
              servingSize: 30,
              servingUnit: 'g',
            },
          ],
        },
      ]);
      prismaMock.waterLog.findMany.mockResolvedValue([]);
      prismaMock.dailyNutrition.upsert.mockResolvedValue({});
      prismaMock.userFoodPreference.upsert.mockResolvedValue({});

      const meal = await service.logMeal(userId, {
        mealType: MealType.POST_WORKOUT,
        timestamp: '2026-08-12T18:00:00.000Z',
        foods: [
          {
            name: 'Whey Isolate',
            calories: 111,
            protein: 25.2,
            carbs: 1.2,
            fat: 0.5,
            fiber: 0.2,
            sugar: 0.6,
            sodium: 63,
            catalogItemId: catalogId,
            servingSize: 30,
            servingUnit: 'g',
          },
        ],
      });

      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
      expect(prismaMock.userFoodPreference.upsert).toHaveBeenCalledTimes(1);
      expect(prismaMock.dailyNutrition.upsert).toHaveBeenCalledTimes(1);
      expect(meal.foods[0].catalogItemId).toBe(catalogId);
    });

    it('rejects private catalogItemId belonging to another user', async () => {
      prismaMock.foodCatalogItem.count.mockResolvedValue(0);

      await expect(
        service.logMeal(userId, {
          mealType: MealType.LUNCH,
          timestamp: '2026-08-12T13:00:00.000Z',
          foods: [
            {
              name: 'Private Food',
              calories: 200,
              protein: 10,
              carbs: 20,
              fat: 8,
              catalogItemId: catalogId,
              servingSize: 100,
              servingUnit: 'g',
            },
          ],
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('deletes owned meal and resets DailyNutrition to 0 when no meals remain', async () => {
      prismaMock.meal.findFirst.mockResolvedValue({
        id: mealId,
        timestamp: new Date('2026-08-12T13:00:00.000Z'),
      });
      prismaMock.meal.deleteMany.mockResolvedValue({ count: 1 });
      prismaMock.meal.findMany.mockResolvedValue([]);
      prismaMock.waterLog.findMany.mockResolvedValue([]);
      prismaMock.dailyNutrition.upsert.mockResolvedValue({});

      const res = await service.deleteMeal(userId, mealId);

      expect(res.deleted).toBe(true);
      expect(res.summary.totalCalories).toBe(0);
      expect(res.summary.totalFiber).toBeNull();
    });

    it('throws NotFoundException when deleting another user meal', async () => {
      prismaMock.meal.findFirst.mockResolvedValue(null);

      await expect(service.deleteMeal(userId, mealId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getAnalytics', () => {
    it('returns insufficientData: true and null trend scores when < 2 days logged', async () => {
      prismaMock.meal.findMany.mockResolvedValue([
        {
          id: mealId,
          type: MealType.LUNCH,
          timestamp: new Date('2026-08-12T13:00:00.000Z'),
          foods: [
            {
              id: 'f-1',
              name: 'Dal',
              calories: 400,
              protein: 20,
              carbs: 50,
              fat: 10,
              fiber: 5,
              sugar: null,
              sodium: null,
              servingSize: 1,
              servingUnit: 'bowl',
            },
          ],
        },
      ]);
      prismaMock.waterLog.findMany.mockResolvedValue([]);
      prismaMock.nutritionGoal.findUnique.mockResolvedValue(null);

      const res = await service.getAnalytics(userId, '7d', '2026-08-12');

      expect(res.daysLogged).toBe(1);
      expect(res.totalDays).toBe(7);
      expect(res.hasSufficientData).toBe(false);
      expect(res.insufficientData).toBe(true);
      expect(res.calorieAdherencePct).toBeNull();
      expect(res.proteinConsistencyPct).toBeNull();
      expect(res.macroSplitPct).toBeNull();
      expect(res.dailySeries).toHaveLength(7);
    });

    it('aggregates adherence, protein consistency, and macroSplitPct when >= 2 days logged', async () => {
      prismaMock.meal.findMany.mockResolvedValue([
        {
          id: 'm1',
          type: MealType.LUNCH,
          timestamp: new Date('2026-08-11T12:00:00.000Z'),
          foods: [
            {
              id: 'f1',
              name: 'Meal 1',
              calories: 2000,
              protein: 150,
              carbs: 200,
              fat: 66.7,
              fiber: 25,
              sugar: null,
              sodium: null,
              servingSize: 1,
              servingUnit: 'serving',
            },
          ],
        },
        {
          id: 'm2',
          type: MealType.LUNCH,
          timestamp: new Date('2026-08-12T12:00:00.000Z'),
          foods: [
            {
              id: 'f2',
              name: 'Meal 2',
              calories: 1800,
              protein: 140,
              carbs: 180,
              fat: 57.8,
              fiber: null,
              sugar: null,
              sodium: null,
              servingSize: 1,
              servingUnit: 'serving',
            },
          ],
        },
      ]);
      prismaMock.waterLog.findMany.mockResolvedValue([]);
      prismaMock.nutritionGoal.findUnique.mockResolvedValue({
        calories: 2000,
        protein: 150,
        carbohydrates: 200,
        fat: 65,
        fiber: 30,
        sugar: 50,
        sodium: 2300,
        water: 2500,
      });

      const res = await service.getAnalytics(userId, '7d', '2026-08-12');

      expect(res.daysLogged).toBe(2);
      expect(res.hasSufficientData).toBe(true);
      expect(res.insufficientData).toBe(false);
      expect(res.averageCalories).toBe(1900);
      expect(res.averageProtein).toBe(145);
      expect(res.calorieAdherencePct).toBe(95);
      expect(res.proteinConsistencyDays).toBe(2);
      expect(res.proteinConsistencyPct).toBe(100);
      expect(res.daysWithFiberLogged).toBe(1);
      expect(res.macroSplitPct).not.toBeNull();
    });
  });

  describe('updateGoals', () => {
    it('enforces sex/age-aware MetabolicCalculator minimum calorie floor', async () => {
      prismaMock.userProfile.findUnique.mockResolvedValue({
        sex: BiologicalSex.MALE,
        age: 29,
      });

      await expect(
        service.updateGoals(userId, {
          calories: 1400,
          protein: 150,
          carbohydrates: 120,
          fat: 45,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('upserts NutritionGoal and syncs active TransformationGoal inside $transaction', async () => {
      prismaMock.userProfile.findUnique.mockResolvedValue({
        sex: BiologicalSex.FEMALE,
        age: 26,
      });
      prismaMock.nutritionGoal.findUnique.mockResolvedValue(null);
      prismaMock.nutritionGoal.upsert.mockImplementation(async ({ create }: any) => ({
        id: 'ng-1',
        ...create,
      }));
      prismaMock.transformationGoal.findFirst.mockResolvedValue({ id: 'tg-1' });
      prismaMock.transformationGoal.update.mockResolvedValue({});

      const res = await service.updateGoals(userId, {
        calories: 1650,
        protein: 130,
        carbohydrates: 170,
        fat: 50,
        water: 2600,
      });

      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
      expect(prismaMock.transformationGoal.update).toHaveBeenCalledWith({
        where: { id: 'tg-1' },
        data: {
          targetCalories: 1650,
          targetProteinG: 130,
          targetCarbsG: 170,
          targetFatG: 50,
          targetFiberG: 30,
          targetWaterMl: 2600,
        },
      });
      expect(res.safetyFloorKcal).toBe(1200);
    });
  });
});
