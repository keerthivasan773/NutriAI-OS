class NutritionGoalDTO {
  const NutritionGoalDTO({
    required this.calories,
    required this.protein,
    required this.carbohydrates,
    required this.fat,
    required this.fiber,
    required this.sugar,
    required this.sodium,
    required this.water,
  });

  factory NutritionGoalDTO.fromJson(Map<String, dynamic> json) =>
      NutritionGoalDTO(
        calories: (json['calories'] as num).toDouble(),
        protein: (json['protein'] as num).toDouble(),
        carbohydrates: (json['carbohydrates'] as num).toDouble(),
        fat: (json['fat'] as num).toDouble(),
        fiber: (json['fiber'] as num).toDouble(),
        sugar: (json['sugar'] as num).toDouble(),
        sodium: (json['sodium'] as num).toDouble(),
        water: (json['water'] as num).toDouble(),
      );
  final double calories;
  final double protein;
  final double carbohydrates;
  final double fat;
  final double fiber;
  final double sugar;
  final double sodium;
  final double water;
}
