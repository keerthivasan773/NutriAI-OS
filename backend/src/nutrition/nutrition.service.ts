import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMealDto, CreateWaterLogDto } from './dto/nutrition.dto';

@Injectable()
export class NutritionService {
  constructor(private readonly prisma: PrismaService) {}

  async getDailyNutrition(userId: string, dateStr: string) {
    const targetDate = new Date(dateStr);
    if (isNaN(targetDate.getTime())) {
      throw new BadRequestException('Invalid date format');
    }
    targetDate.setUTCHours(0, 0, 0, 0);

    const nextDate = new Date(targetDate);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);

    const [daily, goals, meals, waterLogs] = await Promise.all([
      this.prisma.dailyNutrition.findFirst({
        where: { userId, date: { gte: targetDate, lt: nextDate } },
      }),
      this.prisma.nutritionGoal.findUnique({
        where: { userId },
      }),
      this.prisma.meal.findMany({
        where: { userId, timestamp: { gte: targetDate, lt: nextDate } },
        include: { foods: true },
        orderBy: { timestamp: 'asc' },
      }),
      this.prisma.waterLog.findMany({
        where: { userId, timestamp: { gte: targetDate, lt: nextDate } },
        orderBy: { timestamp: 'asc' },
      }),
    ]);

    const summary = daily || {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    };

    const defaultGoals = {
      calories: 2000,
      protein: 150,
      carbohydrates: 250,
      fat: 70,
      fiber: 30,
      sugar: 50,
      sodium: 2300,
      water: 2500,
    };

    return {
      date: targetDate.toISOString(),
      summary: {
        totalCalories: summary.calories,
        totalProtein: summary.protein,
        totalCarbs: summary.carbs,
        totalFat: summary.fat,
      },
      goals: goals || defaultGoals,
      meals: meals.map(meal => ({
        id: meal.id,
        mealType: meal.type,
        timestamp: meal.timestamp.toISOString(),
        foods: meal.foods.map(food => ({
          id: food.id,
          name: food.name,
          calories: food.calories,
          protein: food.protein,
          carbohydrates: food.carbs,
          fat: food.fat,
          servingSize: food.servingSize,
          servingUnit: food.servingUnit,
        })),
      })),
      waterLogs: waterLogs.map(water => ({
        amount: water.amount,
        unit: water.unit,
        timestamp: water.timestamp.toISOString(),
      })),
    };
  }

  async getMeals(userId: string, dateStr: string) {
    const targetDate = new Date(dateStr);
    targetDate.setUTCHours(0, 0, 0, 0);

    const nextDate = new Date(targetDate);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);

    const meals = await this.prisma.meal.findMany({
      where: { userId, timestamp: { gte: targetDate, lt: nextDate } },
      include: { foods: true },
      orderBy: { timestamp: 'asc' },
    });

    return meals.map(meal => ({
      id: meal.id,
      mealType: meal.type,
      timestamp: meal.timestamp.toISOString(),
      foods: meal.foods.map(food => ({
        id: food.id,
        name: food.name,
        calories: food.calories,
        protein: food.protein,
        carbohydrates: food.carbs,
        fat: food.fat,
        servingSize: food.servingSize,
        servingUnit: food.servingUnit,
      })),
    }));
  }

  async logMeal(userId: string, createMealDto: CreateMealDto) {
    // Transactional creation of Meal and Foods
    const meal = await this.prisma.meal.create({
      data: {
        userId,
        type: createMealDto.mealType,
        timestamp: new Date(createMealDto.timestamp),
        foods: {
          create: createMealDto.foods.map(food => ({
            name: food.name,
            calories: food.calories,
            protein: food.protein,
            carbs: food.carbs,
            fat: food.fat,
            servingSize: food.servingSize,
            servingUnit: food.servingUnit,
          })),
        },
      },
      include: { foods: true },
    });

    // Update DailyNutrition
    await this.updateDailyNutrition(userId, new Date(createMealDto.timestamp));

    return {
      id: meal.id,
      mealType: meal.type,
      timestamp: meal.timestamp.toISOString(),
      foods: meal.foods.map(food => ({
        id: food.id,
        name: food.name,
        calories: food.calories,
        protein: food.protein,
        carbohydrates: food.carbs,
        fat: food.fat,
        servingSize: food.servingSize,
        servingUnit: food.servingUnit,
      })),
    };
  }

  async getWater(userId: string, dateStr: string) {
    const targetDate = new Date(dateStr);
    targetDate.setUTCHours(0, 0, 0, 0);

    const nextDate = new Date(targetDate);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);

    const waterLogs = await this.prisma.waterLog.findMany({
      where: { userId, timestamp: { gte: targetDate, lt: nextDate } },
      orderBy: { timestamp: 'asc' },
    });

    return waterLogs.map(water => ({
      amount: water.amount,
      unit: water.unit,
      timestamp: water.timestamp.toISOString(),
    }));
  }

  async logWater(userId: string, createWaterLogDto: CreateWaterLogDto) {
    const water = await this.prisma.waterLog.create({
      data: {
        userId,
        amount: createWaterLogDto.amount,
        unit: createWaterLogDto.unit,
        timestamp: new Date(createWaterLogDto.timestamp),
      },
    });

    return {
      amount: water.amount,
      unit: water.unit,
      timestamp: water.timestamp.toISOString(),
    };
  }

  private async updateDailyNutrition(userId: string, date: Date) {
    const targetDate = new Date(date);
    targetDate.setUTCHours(0, 0, 0, 0);
    const nextDate = new Date(targetDate);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);

    const meals = await this.prisma.meal.findMany({
      where: { userId, timestamp: { gte: targetDate, lt: nextDate } },
      include: { foods: true },
    });

    let totalCalories = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;

    for (const meal of meals) {
      for (const food of meal.foods) {
        totalCalories += food.calories;
        totalProtein += food.protein;
        totalCarbs += food.carbs;
        totalFat += food.fat;
      }
    }

    await this.prisma.dailyNutrition.upsert({
      where: {
        userId_date: {
          userId,
          date: targetDate,
        },
      },
      update: {
        calories: totalCalories,
        protein: totalProtein,
        carbs: totalCarbs,
        fat: totalFat,
      },
      create: {
        userId,
        date: targetDate,
        calories: totalCalories,
        protein: totalProtein,
        carbs: totalCarbs,
        fat: totalFat,
      },
    });
  }
}

