class NutritionSummaryDTO {
  const NutritionSummaryDTO({
    required this.totalCalories,
    required this.totalProtein,
    required this.totalCarbs,
    required this.totalFat,
  });

  factory NutritionSummaryDTO.fromJson(Map<String, dynamic> json) =>
      NutritionSummaryDTO(
        totalCalories: (json['totalCalories'] as num).toDouble(),
        totalProtein: (json['totalProtein'] as num).toDouble(),
        totalCarbs: (json['totalCarbs'] as num).toDouble(),
        totalFat: (json['totalFat'] as num).toDouble(),
      );
  final double totalCalories;
  final double totalProtein;
  final double totalCarbs;
  final double totalFat;
}
