import '../../domain/entities/daily_nutrition_entity.dart';
import '../../domain/entities/food_entity.dart';
import '../../domain/entities/meal_entity.dart';
import '../../domain/entities/nutrition_goal_entity.dart';
import '../../domain/entities/nutrition_summary_entity.dart';
import '../models/daily_nutrition_view_model.dart';
import '../models/food_view_model.dart';
import '../models/meal_view_model.dart';
import '../models/nutrition_goal_view_model.dart';
import '../models/nutrition_summary_view_model.dart';
import '../models/water_view_model.dart';

class NutritionViewModelMapper {
  static DailyNutritionViewModel toViewModel(DailyNutritionEntity entity) {
    return DailyNutritionViewModel(
      summary: toSummaryViewModel(entity.summary),
      goals: toGoalViewModel(entity.goals),
      meals: entity.meals.map((m) => toMealViewModel(m)).toList(),
      water: WaterViewModel(
        consumedLiters: entity.waterLogs.fold(0.0, (sum, w) => sum + w.amount),
        goalLiters: entity.goals.water,
      ),
    );
  }

  static NutritionSummaryViewModel toSummaryViewModel(
    NutritionSummaryEntity entity,
  ) {
    return NutritionSummaryViewModel(
      caloriesConsumed: entity.totalCalories,
      proteinConsumed: entity.totalProtein,
      carbsConsumed: entity.totalCarbs,
      fatConsumed: entity.totalFat,
      fiberConsumed: 0.0, // Domain entity needs fiber added in future
    );
  }

  static NutritionGoalViewModel toGoalViewModel(NutritionGoalEntity entity) {
    return NutritionGoalViewModel(
      calories: entity.calories,
      protein: entity.protein,
      carbs: entity.carbohydrates,
      fat: entity.fat,
      fiber: entity.fiber,
    );
  }

  static MealViewModel toMealViewModel(MealEntity entity) {
    return MealViewModel(
      mealType: entity.mealType,
      foods: entity.foods.map((f) => toFoodViewModel(f)).toList(),
      totalCalories: entity.foods.fold(0.0, (sum, f) => sum + f.calories),
    );
  }

  static FoodViewModel toFoodViewModel(FoodEntity entity) {
    return FoodViewModel(
      name: entity.name,
      calories: entity.calories,
      serving: '${entity.servingSize} ${entity.servingUnit}',
    );
  }
}
