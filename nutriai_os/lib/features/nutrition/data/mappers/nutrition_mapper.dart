import '../../domain/entities/daily_nutrition_entity.dart';
import '../../domain/entities/food_entity.dart';
import '../../domain/entities/meal_entity.dart';
import '../../domain/entities/nutrition_goal_entity.dart';
import '../../domain/entities/nutrition_summary_entity.dart';
import '../../domain/entities/water_entity.dart';
import '../dtos/daily_nutrition_dto.dart';
import '../dtos/food_dto.dart';
import '../dtos/meal_dto.dart';
import '../dtos/nutrition_goal_dto.dart';
import '../dtos/nutrition_summary_dto.dart';
import '../dtos/water_dto.dart';

class NutritionMapper {
  static DailyNutritionEntity toEntity(DailyNutritionDTO dto) {
    return DailyNutritionEntity(
      date: dto.date,
      summary: toSummaryEntity(dto.summary),
      goals: toGoalEntity(dto.goals),
      meals: dto.meals.map((m) => toMealEntity(m)).toList(),
      waterLogs: dto.waterLogs.map((w) => toWaterEntity(w)).toList(),
    );
  }

  static NutritionSummaryEntity toSummaryEntity(NutritionSummaryDTO dto) {
    return NutritionSummaryEntity(
      totalCalories: dto.totalCalories,
      totalProtein: dto.totalProtein,
      totalCarbs: dto.totalCarbs,
      totalFat: dto.totalFat,
    );
  }

  static NutritionGoalEntity toGoalEntity(NutritionGoalDTO dto) {
    return NutritionGoalEntity(
      calories: dto.calories,
      protein: dto.protein,
      carbohydrates: dto.carbohydrates,
      fat: dto.fat,
      fiber: dto.fiber,
      sugar: dto.sugar,
      sodium: dto.sodium,
      water: dto.water,
    );
  }

  static MealEntity toMealEntity(MealDTO dto) {
    return MealEntity(
      id: dto.id,
      mealType: dto.mealType,
      foods: dto.foods.map((f) => toFoodEntity(f)).toList(),
      timestamp: dto.timestamp,
    );
  }

  static FoodEntity toFoodEntity(FoodDTO dto) {
    return FoodEntity(
      id: dto.id,
      name: dto.name,
      calories: dto.calories,
      protein: dto.protein,
      carbohydrates: dto.carbohydrates,
      fat: dto.fat,
      servingSize: dto.servingSize,
      servingUnit: dto.servingUnit,
    );
  }

  static WaterEntity toWaterEntity(WaterDTO dto) {
    return WaterEntity(
      amount: dto.amount,
      unit: dto.unit,
      timestamp: dto.timestamp,
    );
  }

  static MealDTO toMealDto(MealEntity entity) {
    return MealDTO(
      id: entity.id,
      mealType: entity.mealType,
      foods: entity.foods.map((f) => toFoodDto(f)).toList(),
      timestamp: entity.timestamp,
    );
  }

  static FoodDTO toFoodDto(FoodEntity entity) {
    return FoodDTO(
      id: entity.id,
      name: entity.name,
      calories: entity.calories,
      protein: entity.protein,
      carbohydrates: entity.carbohydrates,
      fat: entity.fat,
      servingSize: entity.servingSize,
      servingUnit: entity.servingUnit,
    );
  }
}
