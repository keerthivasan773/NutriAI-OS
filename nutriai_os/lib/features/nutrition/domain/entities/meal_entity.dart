import 'package:equatable/equatable.dart';
import 'food_entity.dart';

class MealEntity extends Equatable {
  const MealEntity({
    required this.id,
    required this.mealType,
    required this.foods,
    required this.timestamp,
    this.notes,
  });
  final String id;
  final String mealType;
  final List<FoodEntity> foods;
  final DateTime timestamp;
  final String? notes;

  @override
  List<Object?> get props => [id, mealType, foods, timestamp, notes];
}
