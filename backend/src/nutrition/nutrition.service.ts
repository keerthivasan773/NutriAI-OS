import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MetabolicCalculator } from '../users/domain/metabolic-calculator';
import {
  CreateMealDto,
  CreateWaterLogDto,
  UpdateNutritionGoalsDto,
} from './dto/nutrition.dto';

const DEFAULT_NUTRITION_GOALS = {
  calories: 2000,
  protein: 150,
  carbohydrates: 250,
  fat: 70,
  fiber: 30,
  sugar: 50,
  sodium: 2300,
  water: 2500,
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

interface FoodRecordLike {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number | null;
  sugar?: number | null;
  sodium?: number | null;
  catalogItemId?: string | null;
  servingSize: number;
  servingUnit: string;
}

interface MealRecordLike {
  id: string;
  type: string;
  timestamp: Date;
  foods: FoodRecordLike[];
}

interface WaterLogLike {
  amount: number;
  unit: string;
  timestamp: Date;
}

@Injectable()
export class NutritionService {
  constructor(private readonly prisma: PrismaService) {}

  async getDailyNutrition(userId: string, dateStr: string) {
    const { start, end } = this.parseUtcDayBounds(dateStr);

    const [daily, goals, meals, waterLogs] = await Promise.all([
      this.prisma.dailyNutrition.findFirst({
        where: { userId, date: { gte: start, lt: end } },
      }),
      this.prisma.nutritionGoal.findUnique({
        where: { userId },
      }),
      this.prisma.meal.findMany({
        where: { userId, timestamp: { gte: start, lt: end } },
        include: { foods: true },
        orderBy: { timestamp: 'asc' },
      }),
      this.prisma.waterLog.findMany({
        where: { userId, timestamp: { gte: start, lt: end } },
        orderBy: { timestamp: 'asc' },
      }),
    ]);

    const computedSummary = this.buildDailySummary(
      meals as MealRecordLike[],
      waterLogs as WaterLogLike[],
      daily,
    );
    const effectiveGoals = goals ?? DEFAULT_NUTRITION_GOALS;

    return {
      date: start.toISOString(),
      summary: computedSummary,
      goals: effectiveGoals,
      remaining: {
        calories: round1(effectiveGoals.calories - computedSummary.totalCalories),
        protein: round1(effectiveGoals.protein - computedSummary.totalProtein),
        carbohydrates: round1(
          effectiveGoals.carbohydrates - computedSummary.totalCarbs,
        ),
        carbs: round1(effectiveGoals.carbohydrates - computedSummary.totalCarbs),
        fat: round1(effectiveGoals.fat - computedSummary.totalFat),
        fiber: round1(
          effectiveGoals.fiber - (computedSummary.totalFiber ?? 0),
        ),
        water: Math.round(effectiveGoals.water - computedSummary.totalWaterMl),
      },
      meals: (meals as MealRecordLike[]).map((meal) => this.mapMeal(meal)),
      waterLogs: (waterLogs as WaterLogLike[]).map((water) => ({
        amount: water.amount,
        unit: water.unit,
        timestamp: water.timestamp.toISOString(),
      })),
    };
  }

  async getMeals(userId: string, dateStr: string) {
    const { start, end } = this.parseUtcDayBounds(dateStr);

    const meals = await this.prisma.meal.findMany({
      where: { userId, timestamp: { gte: start, lt: end } },
      include: { foods: true },
      orderBy: { timestamp: 'asc' },
    });

    return (meals as MealRecordLike[]).map((meal) => this.mapMeal(meal));
  }

  async logMeal(userId: string, createMealDto: CreateMealDto) {
    const mealDate = new Date(createMealDto.timestamp);
    if (isNaN(mealDate.getTime())) {
      throw new BadRequestException('Invalid meal timestamp');
    }

    const catalogItemCounts = new Map<string, number>();
    for (const food of createMealDto.foods) {
      if (food.catalogItemId) {
        catalogItemCounts.set(
          food.catalogItemId,
          (catalogItemCounts.get(food.catalogItemId) ?? 0) + 1,
        );
      }
    }
    const distinctCatalogIds = Array.from(catalogItemCounts.keys());

    const meal = await this.prisma.$transaction(async (tx) => {
      if (distinctCatalogIds.length > 0) {
        const visibleCount = await tx.foodCatalogItem.count({
          where: {
            id: { in: distinctCatalogIds },
            OR: [{ createdByUserId: null }, { createdByUserId: userId }],
          },
        });
        if (visibleCount !== distinctCatalogIds.length) {
          throw new NotFoundException(
            'One or more referenced food catalog items were not found',
          );
        }
      }

      const createdMeal = await tx.meal.create({
        data: {
          userId,
          type: createMealDto.mealType,
          timestamp: mealDate,
          foods: {
            create: createMealDto.foods.map((food) => ({
              name: food.name,
              calories: food.calories,
              protein: food.protein,
              carbs: food.carbs,
              fat: food.fat,
              fiber: food.fiber ?? null,
              sugar: food.sugar ?? null,
              sodium: food.sodium ?? null,
              catalogItemId: food.catalogItemId ?? null,
              servingSize: food.servingSize,
              servingUnit: food.servingUnit,
            })),
          },
        },
        include: { foods: true },
      });

      for (const [catalogItemId, count] of catalogItemCounts.entries()) {
        await tx.userFoodPreference.upsert({
          where: { userId_foodItemId: { userId, foodItemId: catalogItemId } },
          create: {
            userId,
            foodItemId: catalogItemId,
            isFavorite: false,
            useCount: count,
            lastUsedAt: mealDate,
          },
          update: {
            useCount: { increment: count },
            lastUsedAt: mealDate,
          },
        });
      }

      await this.recalculateDailyNutritionTx(tx, userId, mealDate);

      return createdMeal;
    });

    return this.mapMeal(meal as MealRecordLike);
  }

  async deleteMeal(userId: string, mealId: string) {
    const summary = await this.prisma.$transaction(async (tx) => {
      const existingMeal = await tx.meal.findFirst({
        where: { id: mealId, userId },
        select: { id: true, timestamp: true },
      });

      if (!existingMeal) {
        throw new NotFoundException('Meal not found');
      }

      const deleted = await tx.meal.deleteMany({
        where: { id: mealId, userId },
      });

      if (deleted.count === 0) {
        throw new NotFoundException('Meal not found');
      }

      return this.recalculateDailyNutritionTx(tx, userId, existingMeal.timestamp);
    });

    return {
      deleted: true,
      mealId,
      summary,
    };
  }

  async getWater(userId: string, dateStr: string) {
    const { start, end } = this.parseUtcDayBounds(dateStr);

    const waterLogs = await this.prisma.waterLog.findMany({
      where: { userId, timestamp: { gte: start, lt: end } },
      orderBy: { timestamp: 'asc' },
    });

    return waterLogs.map((water) => ({
      amount: water.amount,
      unit: water.unit,
      timestamp: water.timestamp.toISOString(),
    }));
  }

  async logWater(userId: string, createWaterLogDto: CreateWaterLogDto) {
    const timestamp = new Date(createWaterLogDto.timestamp);
    if (isNaN(timestamp.getTime())) {
      throw new BadRequestException('Invalid water log timestamp');
    }

    const water = await this.prisma.waterLog.create({
      data: {
        userId,
        amount: createWaterLogDto.amount,
        unit: createWaterLogDto.unit,
        timestamp,
      },
    });

    return {
      amount: water.amount,
      unit: water.unit,
      timestamp: water.timestamp.toISOString(),
    };
  }

  async getAnalytics(
    userId: string,
    range: '7d' | '30d' = '7d',
    endDateStr?: string,
  ) {
    const totalDays = range === '30d' ? 30 : 7;
    const endDay = endDateStr
      ? this.parseUtcDayBounds(endDateStr).start
      : this.getTodayUtcMidnight();

    const startDay = new Date(endDay);
    startDay.setUTCDate(startDay.getUTCDate() - (totalDays - 1));

    const endExclusive = new Date(endDay);
    endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

    const [meals, waterLogs, goals] = await Promise.all([
      this.prisma.meal.findMany({
        where: { userId, timestamp: { gte: startDay, lt: endExclusive } },
        include: { foods: true },
        orderBy: { timestamp: 'asc' },
      }),
      this.prisma.waterLog.findMany({
        where: { userId, timestamp: { gte: startDay, lt: endExclusive } },
        orderBy: { timestamp: 'asc' },
      }),
      this.prisma.nutritionGoal.findUnique({
        where: { userId },
      }),
    ]);

    const effectiveGoals = goals ?? DEFAULT_NUTRITION_GOALS;
    const mealsByDay = new Map<string, MealRecordLike[]>();
    const waterByDay = new Map<string, number>();

    for (const meal of meals as MealRecordLike[]) {
      const key = toUtcDateKey(meal.timestamp);
      const list = mealsByDay.get(key) ?? [];
      list.push(meal);
      mealsByDay.set(key, list);
    }

    for (const water of waterLogs) {
      const key = toUtcDateKey(water.timestamp);
      waterByDay.set(key, (waterByDay.get(key) ?? 0) + water.amount);
    }

    const dailySeries: Array<{
      date: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber: number | null;
      waterMl: number;
      mealsLogged: number;
      hasLoggedMeals: boolean;
    }> = [];

    let daysLogged = 0;
    let daysWithFiberLogged = 0;
    let sumLoggedCalories = 0;
    let sumLoggedProtein = 0;
    let sumLoggedCarbs = 0;
    let sumLoggedFat = 0;
    let sumLoggedFiber = 0;
    let sumLoggedWaterMl = 0;
    let loggedFiberDaysCount = 0;
    let adherenceSum = 0;
    let proteinConsistencyDays = 0;

    for (let i = 0; i < totalDays; i += 1) {
      const cursor = new Date(startDay);
      cursor.setUTCDate(startDay.getUTCDate() + i);
      const dateKey = toUtcDateKey(cursor);

      const dayMeals = mealsByDay.get(dateKey) ?? [];
      const dayWaterMl = waterByDay.get(dateKey) ?? 0;
      const summary = this.buildDailySummary(dayMeals, [
        { amount: dayWaterMl, unit: 'ml', timestamp: cursor },
      ]);

      const hasLoggedMeals = dayMeals.length > 0;
      if (hasLoggedMeals) {
        daysLogged += 1;
        sumLoggedCalories += summary.totalCalories;
        sumLoggedProtein += summary.totalProtein;
        sumLoggedCarbs += summary.totalCarbs;
        sumLoggedFat += summary.totalFat;
        sumLoggedWaterMl += dayWaterMl;
        if (summary.totalFiber !== null) {
          sumLoggedFiber += summary.totalFiber;
          loggedFiberDaysCount += 1;
        }

        if (effectiveGoals.calories > 0) {
          const dayAdherence = Math.max(
            0,
            100 -
              (Math.abs(summary.totalCalories - effectiveGoals.calories) /
                effectiveGoals.calories) *
                100,
          );
          adherenceSum += dayAdherence;
        }

        if (summary.totalProtein >= effectiveGoals.protein * 0.9) {
          proteinConsistencyDays += 1;
        }
      }

      if (summary.totalFiber !== null) {
        daysWithFiberLogged += 1;
      }

      dailySeries.push({
        date: dateKey,
        calories: summary.totalCalories,
        protein: summary.totalProtein,
        carbs: summary.totalCarbs,
        fat: summary.totalFat,
        fiber: summary.totalFiber,
        waterMl: dayWaterMl,
        mealsLogged: dayMeals.length,
        hasLoggedMeals,
      });
    }

    const hasSufficientData = daysLogged >= 2;
    const insufficientData = daysLogged < 2;

    const totalMacroKcal =
      sumLoggedProtein * 4 + sumLoggedCarbs * 4 + sumLoggedFat * 9;

    const macroSplitPct =
      hasSufficientData && totalMacroKcal > 0
        ? {
            protein: round1(((sumLoggedProtein * 4) / totalMacroKcal) * 100),
            carbs: round1(((sumLoggedCarbs * 4) / totalMacroKcal) * 100),
            fat: round1(((sumLoggedFat * 9) / totalMacroKcal) * 100),
          }
        : null;

    const avgCalories = hasSufficientData ? round1(sumLoggedCalories / daysLogged) : null;
    const avgProtein = hasSufficientData ? round1(sumLoggedProtein / daysLogged) : null;
    const avgCarbs = hasSufficientData ? round1(sumLoggedCarbs / daysLogged) : null;
    const avgFat = hasSufficientData ? round1(sumLoggedFat / daysLogged) : null;
    const avgFiber =
      hasSufficientData && loggedFiberDaysCount > 0
        ? round1(sumLoggedFiber / loggedFiberDaysCount)
        : null;
    const avgWaterMl = hasSufficientData ? Math.round(sumLoggedWaterMl / daysLogged) : null;
    const adherencePct = hasSufficientData
      ? Math.min(100, Math.max(0, round1(adherenceSum / daysLogged)))
      : null;

    return {
      range,
      startDate: toUtcDateKey(startDay),
      endDate: toUtcDateKey(endDay),
      daysLogged,
      totalDays,
      hasSufficientData,
      insufficientData,
      averageCalories: avgCalories,
      averageProtein: avgProtein,
      averageCarbs: avgCarbs,
      averageFat: avgFat,
      calorieAdherencePct: adherencePct,
      adherencePct,
      averages: {
        calories: avgCalories,
        protein: avgProtein,
        carbs: avgCarbs,
        fat: avgFat,
        fiber: avgFiber,
        waterMl: avgWaterMl,
      },
      goals: effectiveGoals,
      proteinConsistencyPct: hasSufficientData
        ? round1((proteinConsistencyDays / daysLogged) * 100)
        : null,
      proteinConsistencyDays: hasSufficientData ? proteinConsistencyDays : 0,
      macroSplitPct,
      daysWithFiberLogged,
      dailySeries,
    };
  }

  async updateGoals(userId: string, dto: UpdateNutritionGoalsDto) {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { sex: true, age: true },
    });

    const minCalorieFloor = MetabolicCalculator.getSafetyFloorKcal(
      profile?.sex ?? null,
      profile?.age ?? 18,
    );
    const targetCalories = Math.round(dto.calories);

    if (targetCalories < minCalorieFloor) {
      throw new BadRequestException(
        `Target calories (${targetCalories} kcal) cannot be below safe minimum floor of ${minCalorieFloor} kcal`,
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const existingGoal = await tx.nutritionGoal.findUnique({
        where: { userId },
      });

      const fiber = Math.round(
        dto.fiber ?? existingGoal?.fiber ?? DEFAULT_NUTRITION_GOALS.fiber,
      );
      const sugar = Math.round(
        dto.sugar ?? existingGoal?.sugar ?? DEFAULT_NUTRITION_GOALS.sugar,
      );
      const sodium = Math.round(
        dto.sodium ?? existingGoal?.sodium ?? DEFAULT_NUTRITION_GOALS.sodium,
      );
      const water = Math.round(
        dto.water ?? existingGoal?.water ?? DEFAULT_NUTRITION_GOALS.water,
      );

      const protein = Math.round(dto.protein);
      const carbohydrates = Math.round(dto.carbohydrates);
      const fat = Math.round(dto.fat);

      const nutritionGoal = await tx.nutritionGoal.upsert({
        where: { userId },
        create: {
          userId,
          calories: targetCalories,
          protein,
          carbohydrates,
          fat,
          fiber,
          sugar,
          sodium,
          water,
        },
        update: {
          calories: targetCalories,
          protein,
          carbohydrates,
          fat,
          fiber,
          sugar,
          sodium,
          water,
        },
      });

      const activeTransformationGoal = await tx.transformationGoal.findFirst({
        where: { userId, isActive: true },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      });

      if (activeTransformationGoal) {
        await tx.transformationGoal.update({
          where: { id: activeTransformationGoal.id },
          data: {
            targetCalories,
            targetProteinG: protein,
            targetCarbsG: carbohydrates,
            targetFatG: fat,
            targetFiberG: fiber,
            targetWaterMl: water,
          },
        });
      }

      return nutritionGoal;
    });

    return {
      ...result,
      safetyFloorKcal: minCalorieFloor,
    };
  }

  private async recalculateDailyNutritionTx(
    tx: Prisma.TransactionClient,
    userId: string,
    date: Date,
  ) {
    const { start, end } = this.parseUtcDayBounds(date.toISOString());

    const [meals, waterLogs] = await Promise.all([
      tx.meal.findMany({
        where: { userId, timestamp: { gte: start, lt: end } },
        include: { foods: true },
      }),
      tx.waterLog.findMany({
        where: { userId, timestamp: { gte: start, lt: end } },
      }),
    ]);

    const summary = this.buildDailySummary(
      meals as MealRecordLike[],
      waterLogs as WaterLogLike[],
    );

    await tx.dailyNutrition.upsert({
      where: {
        userId_date: {
          userId,
          date: start,
        },
      },
      update: {
        calories: summary.totalCalories,
        protein: summary.totalProtein,
        carbs: summary.totalCarbs,
        fat: summary.totalFat,
        fiber: summary.totalFiber,
      },
      create: {
        userId,
        date: start,
        calories: summary.totalCalories,
        protein: summary.totalProtein,
        carbs: summary.totalCarbs,
        fat: summary.totalFat,
        fiber: summary.totalFiber,
      },
    });

    return summary;
  }

  private buildDailySummary(
    meals: MealRecordLike[],
    waterLogs: WaterLogLike[],
    dailyOverride?: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
    } | null,
  ) {
    let totalCalories = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;
    let fiberSum = 0;
    let sugarSum = 0;
    let sodiumSum = 0;
    let measuredFiberItems = 0;
    let measuredSugarItems = 0;
    let measuredSodiumItems = 0;
    let totalFoodItems = 0;

    for (const meal of meals) {
      for (const food of meal.foods) {
        totalFoodItems += 1;
        totalCalories += food.calories;
        totalProtein += food.protein;
        totalCarbs += food.carbs;
        totalFat += food.fat;

        if (food.fiber !== undefined && food.fiber !== null) {
          measuredFiberItems += 1;
          fiberSum += food.fiber;
        }
        if (food.sugar !== undefined && food.sugar !== null) {
          measuredSugarItems += 1;
          sugarSum += food.sugar;
        }
        if (food.sodium !== undefined && food.sodium !== null) {
          measuredSodiumItems += 1;
          sodiumSum += food.sodium;
        }
      }
    }

    const totalWaterMl = waterLogs.reduce((acc, w) => acc + w.amount, 0);

    return {
      totalCalories: round1(dailyOverride?.calories ?? totalCalories),
      totalProtein: round1(dailyOverride?.protein ?? totalProtein),
      totalCarbs: round1(dailyOverride?.carbs ?? totalCarbs),
      totalFat: round1(dailyOverride?.fat ?? totalFat),
      totalFiber: measuredFiberItems > 0 ? round1(fiberSum) : null,
      totalSugar: measuredSugarItems > 0 ? round1(sugarSum) : null,
      totalSodium: measuredSodiumItems > 0 ? round1(sodiumSum) : null,
      totalWaterMl,
      micronutrientCoverage: {
        measuredFiberItems,
        measuredSugarItems,
        measuredSodiumItems,
        totalFoodItems,
        fiberTrackedFoods: measuredFiberItems,
        sugarTrackedFoods: measuredSugarItems,
        sodiumTrackedFoods: measuredSodiumItems,
        totalFoods: totalFoodItems,
      },
    };
  }

  private mapMeal(meal: MealRecordLike) {
    return {
      id: meal.id,
      mealType: meal.type,
      timestamp: meal.timestamp.toISOString(),
      foods: meal.foods.map((food) => ({
        id: food.id,
        name: food.name,
        calories: food.calories,
        protein: food.protein,
        carbohydrates: food.carbs,
        fat: food.fat,
        fiber: food.fiber ?? null,
        sugar: food.sugar ?? null,
        sodium: food.sodium ?? null,
        catalogItemId: food.catalogItemId ?? null,
        servingSize: food.servingSize,
        servingUnit: food.servingUnit,
      })),
    };
  }

  private parseUtcDayBounds(dateStr: string): { start: Date; end: Date } {
    if (!dateStr || typeof dateStr !== 'string' || !dateStr.trim()) {
      throw new BadRequestException('Date is required');
    }

    const trimmed = dateStr.trim();
    const datePrefixMatch = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(trimmed);
    if (!datePrefixMatch) {
      throw new BadRequestException('Invalid date format');
    }

    const year = Number.parseInt(datePrefixMatch[1], 10);
    const month = Number.parseInt(datePrefixMatch[2], 10);
    const day = Number.parseInt(datePrefixMatch[3], 10);

    const parsed = new Date(trimmed);
    if (isNaN(parsed.getTime())) {
      throw new BadRequestException('Invalid date format');
    }

    // Prevent silent calendar rollover such as 2026-02-30 -> 2026-03-02
    const utcCheck = new Date(Date.UTC(year, month - 1, day));
    if (
      utcCheck.getUTCFullYear() !== year ||
      utcCheck.getUTCMonth() !== month - 1 ||
      utcCheck.getUTCDate() !== day
    ) {
      throw new BadRequestException('Invalid calendar date');
    }

    const start = new Date(parsed);
    start.setUTCHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);

    return { start, end };
  }

  private getTodayUtcMidnight(): Date {
    const now = new Date();
    now.setUTCHours(0, 0, 0, 0);
    return now;
  }
}
