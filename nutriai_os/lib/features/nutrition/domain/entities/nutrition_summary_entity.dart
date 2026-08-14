import 'package:equatable/equatable.dart';

class NutritionSummaryEntity extends Equatable {
  const NutritionSummaryEntity({
    required this.totalCalories,
    required this.totalProtein,
    required this.totalCarbs,
    required this.totalFat,
  });
  final double totalCalories;
  final double totalProtein;
  final double totalCarbs;
  final double totalFat;

  @override
  List<Object?> get props => [
        totalCalories,
        totalProtein,
        totalCarbs,
        totalFat,
      ];
}
