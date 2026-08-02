class MetricViewModel {
  final String title;
  final String value;
  final String unit;
  final String iconCode;
  final String? trend;
  final double? progress;

  const MetricViewModel({
    required this.title,
    required this.value,
    required this.unit,
    required this.iconCode,
    this.trend,
    this.progress,
  });
}
