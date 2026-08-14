class NutritionInsightViewModel {
  const NutritionInsightViewModel({
    required this.title,
    required this.description,
    required this.icon,
    required this.severity,
    required this.category,
  });
  final String title;
  final String description;
  final String icon;
  final int severity; // 0 = Info, 1 = Warning, 2 = Success
  final String category;
}
