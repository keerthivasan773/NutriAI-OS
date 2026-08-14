class NutritionSummaryViewModel {
  const NutritionSummaryViewModel({
    required this.caloriesConsumed,
    required this.proteinConsumed,
    required this.carbsConsumed,
    required this.fatConsumed,
    required this.fiberConsumed,
  });
  final double caloriesConsumed;
  final double proteinConsumed;
  final double carbsConsumed;
  final double fatConsumed;
  final double fiberConsumed;
}
