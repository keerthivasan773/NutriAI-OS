import 'package:nutriai_os/features/nutrition/data/dtos/daily_nutrition_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/meal_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/water_dto.dart';

abstract class LocalNutritionDataSource {
  Future<DailyNutritionDTO?> fetchDailyNutrition(DateTime date);
  Future<List<MealDTO>> fetchMeals(DateTime date);
  Future<List<WaterDTO>> fetchWater(DateTime date);
  Future<void> saveDailyNutrition(DailyNutritionDTO dailyData);
}
