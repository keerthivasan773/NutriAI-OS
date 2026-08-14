import 'food_dto.dart';

class MealDTO {
  const MealDTO({
    required this.id,
    required this.mealType,
    required this.foods,
    required this.timestamp,
  });

  factory MealDTO.fromJson(Map<String, dynamic> json) => MealDTO(
        id: json['id'] as String,
        mealType: json['mealType'] as String,
        foods: (json['foods'] as List)
            .map((e) => FoodDTO.fromJson(e as Map<String, dynamic>))
            .toList(),
        timestamp: DateTime.parse(json['timestamp'] as String),
      );
  final String id;
  final String mealType;
  final List<FoodDTO> foods;
  final DateTime timestamp;

  Map<String, dynamic> toJson() => {
        'id': id,
        'mealType': mealType,
        'foods': foods.map((e) => e.toJson()).toList(),
        'timestamp': timestamp.toIso8601String(),
      };
}
