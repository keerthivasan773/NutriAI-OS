class FoodDTO {
  const FoodDTO({
    required this.id,
    required this.name,
    required this.calories,
    required this.protein,
    required this.carbohydrates,
    required this.fat,
    required this.servingSize,
    required this.servingUnit,
  });

  factory FoodDTO.fromJson(Map<String, dynamic> json) => FoodDTO(
        id: (json['id'] as String?) ?? '',
        name: json['name'] as String,
        calories: (json['calories'] as num).toDouble(),
        protein: (json['protein'] as num).toDouble(),
        carbohydrates:
            ((json['carbohydrates'] ?? json['carbs']) as num).toDouble(),
        fat: (json['fat'] as num).toDouble(),
        servingSize: (json['servingSize'] as num).toDouble(),
        servingUnit: json['servingUnit'] as String,
      );
  final String id;
  final String name;
  final double calories;
  final double protein;
  final double carbohydrates;
  final double fat;
  final double servingSize;
  final String servingUnit;

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'calories': calories,
        'protein': protein,
        'carbs': carbohydrates,
        'fat': fat,
        'servingSize': servingSize,
        'servingUnit': servingUnit,
      };
}
