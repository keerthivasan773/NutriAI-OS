import 'package:equatable/equatable.dart';

class NutritionGoalEntity extends Equatable {
  const NutritionGoalEntity({
    required this.calories,
    required this.protein,
    required this.carbohydrates,
    required this.fat,
    required this.fiber,
    required this.sugar,
    required this.sodium,
    required this.water,
  });
  final double calories;
  final double protein;
  final double carbohydrates;
  final double fat;
  final double fiber;
  final double sugar;
  final double sodium;
  final double water;

  @override
  List<Object?> get props => [
        calories,
        protein,
        carbohydrates,
        fat,
        fiber,
        sugar,
        sodium,
        water,
      ];
}
