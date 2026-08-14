class DetectedFoodDto {
  const DetectedFoodDto({
    required this.name,
    required this.estimatedQuantity,
    required this.unit,
    required this.calories,
    required this.protein,
    required this.carbs,
    required this.fat,
    required this.confidence,
  });

  factory DetectedFoodDto.fromJson(Map<String, dynamic> json) {
    return DetectedFoodDto(
      name: json['name'] as String? ?? 'Unknown Food',
      estimatedQuantity: (json['estimatedQuantity'] as num?)?.toDouble() ?? 0.0,
      unit: json['unit'] as String? ?? 'g',
      calories: (json['calories'] as num?)?.toDouble() ?? 0.0,
      protein: (json['protein'] as num?)?.toDouble() ?? 0.0,
      carbs: (json['carbs'] as num?)?.toDouble() ?? 0.0,
      fat: (json['fat'] as num?)?.toDouble() ?? 0.0,
      confidence: (json['confidence'] as num?)?.toDouble() ?? 0.0,
    );
  }

  final String name;
  final double estimatedQuantity;
  final String unit;
  final double calories;
  final double protein;
  final double carbs;
  final double fat;
  final double confidence;

  Map<String, dynamic> toJson() {
    return {
      'name': name,
      'estimatedQuantity': estimatedQuantity,
      'unit': unit,
      'calories': calories,
      'protein': protein,
      'carbs': carbs,
      'fat': fat,
      'confidence': confidence,
    };
  }
}

class MealAnalysisDto {
  const MealAnalysisDto({
    required this.mealName,
    required this.mealType,
    required this.foods,
    required this.totalCalories,
    required this.totalProtein,
    required this.totalCarbs,
    required this.totalFat,
    required this.confidence,
    this.notes,
  });

  factory MealAnalysisDto.fromJson(Map<String, dynamic> json) {
    final rawFoods = json['foods'] as List<dynamic>? ?? [];
    final foodsList = rawFoods
        .map((e) => DetectedFoodDto.fromJson(e as Map<String, dynamic>))
        .toList();

    return MealAnalysisDto(
      mealName: json['mealName'] as String? ?? 'Estimated Meal',
      mealType: json['mealType'] as String? ?? 'LUNCH',
      foods: foodsList,
      totalCalories: (json['totalCalories'] as num?)?.toDouble() ?? 0.0,
      totalProtein: (json['totalProtein'] as num?)?.toDouble() ?? 0.0,
      totalCarbs: (json['totalCarbs'] as num?)?.toDouble() ?? 0.0,
      totalFat: (json['totalFat'] as num?)?.toDouble() ?? 0.0,
      confidence: (json['confidence'] as num?)?.toDouble() ?? 0.0,
      notes: json['notes'] as String?,
    );
  }

  final String mealName;
  final String mealType;
  final List<DetectedFoodDto> foods;
  final double totalCalories;
  final double totalProtein;
  final double totalCarbs;
  final double totalFat;
  final double confidence;
  final String? notes;

  Map<String, dynamic> toJson() {
    return {
      'mealName': mealName,
      'mealType': mealType,
      'foods': foods.map((e) => e.toJson()).toList(),
      'totalCalories': totalCalories,
      'totalProtein': totalProtein,
      'totalCarbs': totalCarbs,
      'totalFat': totalFat,
      'confidence': confidence,
      'notes': notes,
    };
  }
}
