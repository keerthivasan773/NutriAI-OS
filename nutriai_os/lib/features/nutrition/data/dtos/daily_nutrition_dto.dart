import 'meal_dto.dart';
import 'nutrition_goal_dto.dart';
import 'nutrition_summary_dto.dart';
import 'water_dto.dart';

class DailyNutritionDTO {
  const DailyNutritionDTO({
    required this.date,
    required this.summary,
    required this.goals,
    required this.meals,
    required this.waterLogs,
  });

  factory DailyNutritionDTO.fromJson(Map<String, dynamic> json) =>
      DailyNutritionDTO(
        date: DateTime.parse(json['date'] as String),
        summary: NutritionSummaryDTO.fromJson(
          json['summary'] as Map<String, dynamic>,
        ),
        goals: NutritionGoalDTO.fromJson(json['goals'] as Map<String, dynamic>),
        meals: (json['meals'] as List)
            .map((e) => MealDTO.fromJson(e as Map<String, dynamic>))
            .toList(),
        waterLogs: (json['waterLogs'] as List)
            .map((e) => WaterDTO.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
  final DateTime date;
  final NutritionSummaryDTO summary;
  final NutritionGoalDTO goals;
  final List<MealDTO> meals;
  final List<WaterDTO> waterLogs;
}
