import 'package:equatable/equatable.dart';
import 'meal_entity.dart';
import 'water_entity.dart';
import 'nutrition_summary_entity.dart';
import 'nutrition_goal_entity.dart';

class DailyNutritionEntity extends Equatable {
  const DailyNutritionEntity({
    required this.date,
    required this.summary,
    required this.goals,
    required this.meals,
    required this.waterLogs,
  });
  final DateTime date;
  final NutritionSummaryEntity summary;
  final NutritionGoalEntity goals;
  final List<MealEntity> meals;
  final List<WaterEntity> waterLogs;

  @override
  List<Object?> get props => [date, summary, goals, meals, waterLogs];
}
