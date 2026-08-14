import 'package:drift/drift.dart';
import 'package:nutriai_os/core/local_storage/database.dart';
import 'package:nutriai_os/features/nutrition/data/datasources/local_nutrition_data_source.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/daily_nutrition_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/meal_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/food_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/water_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/nutrition_summary_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/nutrition_goal_dto.dart';
import 'package:intl/intl.dart';

class LocalNutritionDataSourceImpl implements LocalNutritionDataSource {
  const LocalNutritionDataSourceImpl(this.db);
  final AppDatabase db;

  String _formatDate(DateTime date) => DateFormat('yyyy-MM-dd').format(date);

  @override
  Future<DailyNutritionDTO?> fetchDailyNutrition(DateTime date) async {
    final dateStr = _formatDate(date);

    final row = await (db.select(db.dailyNutritionTable)
          ..where((t) => t.date.equals(dateStr)))
        .getSingleOrNull();

    if (row == null) return null;

    final meals = await fetchMeals(date);
    final waterLogs = await fetchWater(date);

    return DailyNutritionDTO(
      date: DateTime.parse(row.date),
      summary: NutritionSummaryDTO(
        totalCalories: row.calories,
        totalProtein: row.protein,
        totalCarbs: row.carbs,
        totalFat: row.fat,
      ),
      goals: NutritionGoalDTO(
        calories: row.goalCalories,
        protein: row.goalProtein,
        carbohydrates: row.goalCarbs,
        fat: row.goalFat,
        fiber: row.goalFiber,
        water: row.goalWater,
        sodium: 0.0, // default if not in db
        sugar: 0.0, // default if not in db
      ),
      meals: meals,
      waterLogs: waterLogs,
    );
  }

  @override
  Future<List<MealDTO>> fetchMeals(DateTime date) async {
    final dateStr = _formatDate(date);

    final mealRows = await (db.select(db.mealsTable)
          ..where((t) => t.date.equals(dateStr)))
        .get();

    final result = <MealDTO>[];
    for (final m in mealRows) {
      final foodRows = await (db.select(db.foodsTable)
            ..where((t) => t.mealId.equals(m.id)))
          .get();

      final foods = foodRows
          .map(
            (f) => FoodDTO(
              id: f.id,
              name: f.name,
              calories: f.calories,
              protein: f.protein,
              carbohydrates: f.carbohydrates,
              fat: f.fat,
              servingSize: f.servingSize,
              servingUnit: f.servingUnit,
            ),
          )
          .toList();

      result.add(
        MealDTO(
          id: m.id,
          mealType: m.mealType,
          timestamp: m.timestamp,
          foods: foods,
        ),
      );
    }
    return result;
  }

  @override
  Future<List<WaterDTO>> fetchWater(DateTime date) async {
    final dateStr = _formatDate(date);

    final rows = await (db.select(db.waterLogsTable)
          ..where((t) => t.date.equals(dateStr)))
        .get();

    return rows
        .map(
          (w) => WaterDTO(
            amount: w.amount,
            unit: w.unit,
            timestamp: w.timestamp,
          ),
        )
        .toList();
  }

  @override
  Future<void> saveDailyNutrition(DailyNutritionDTO dailyData) async {
    final dateStr = _formatDate(dailyData.date);

    await db.transaction(() async {
      await db.into(db.dailyNutritionTable).insertOnConflictUpdate(
            DailyNutritionTableCompanion(
              date: Value(dateStr),
              calories: Value(dailyData.summary.totalCalories),
              protein: Value(dailyData.summary.totalProtein),
              carbs: Value(dailyData.summary.totalCarbs),
              fat: Value(dailyData.summary.totalFat),
              goalCalories: Value(dailyData.goals.calories),
              goalProtein: Value(dailyData.goals.protein),
              goalCarbs: Value(dailyData.goals.carbohydrates),
              goalFat: Value(dailyData.goals.fat),
              goalFiber: Value(dailyData.goals.fiber),
              goalWater: Value(dailyData.goals.water),
              cachedAt: Value(DateTime.now()),
            ),
          );

      // Clean existing meals/water for this date to avoid orphans if they were removed remotely
      await (db.delete(db.mealsTable)..where((t) => t.date.equals(dateStr)))
          .go();
      await (db.delete(db.waterLogsTable)..where((t) => t.date.equals(dateStr)))
          .go();

      for (final meal in dailyData.meals) {
        await saveMeal(meal, dateStr);
      }

      for (final water in dailyData.waterLogs) {
        await saveWaterLog(water, dateStr);
      }
    });
  }

  Future<void> saveMeal(MealDTO meal, String dateStr) async {
    await db.into(db.mealsTable).insertOnConflictUpdate(
          MealsTableCompanion(
            id: Value(meal.id),
            date: Value(dateStr),
            mealType: Value(meal.mealType),
            timestamp: Value(meal.timestamp),
            cachedAt: Value(DateTime.now()),
          ),
        );

    for (final food in meal.foods) {
      await db.into(db.foodsTable).insertOnConflictUpdate(
            FoodsTableCompanion(
              id: Value(food.id),
              mealId: Value(meal.id),
              name: Value(food.name),
              calories: Value(food.calories),
              protein: Value(food.protein),
              carbohydrates: Value(food.carbohydrates),
              fat: Value(food.fat),
              servingSize: Value(food.servingSize),
              servingUnit: Value(food.servingUnit),
            ),
          );
    }
  }

  Future<void> saveWaterLog(WaterDTO water, String dateStr) async {
    // Generate a unique ID if one is not provided, since WaterDTO doesn't have an ID
    // For cache purposes, we can construct an ID from date and timestamp
    final id = 'water_${dateStr}_${water.timestamp.millisecondsSinceEpoch}';

    await db.into(db.waterLogsTable).insertOnConflictUpdate(
          WaterLogsTableCompanion(
            id: Value(id),
            date: Value(dateStr),
            amount: Value(water.amount),
            unit: Value(water.unit),
            timestamp: Value(water.timestamp),
          ),
        );
  }
}
