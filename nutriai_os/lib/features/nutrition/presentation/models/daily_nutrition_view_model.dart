import 'meal_view_model.dart';
import 'nutrition_goal_view_model.dart';
import 'nutrition_summary_view_model.dart';
import 'water_view_model.dart';

class DailyNutritionViewModel {
  const DailyNutritionViewModel({
    required this.summary,
    required this.goals,
    required this.meals,
    required this.water,
  });
  final NutritionSummaryViewModel summary;
  final NutritionGoalViewModel goals;
  final List<MealViewModel> meals;
  final WaterViewModel water;
}
