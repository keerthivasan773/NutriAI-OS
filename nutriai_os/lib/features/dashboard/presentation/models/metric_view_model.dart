class MetricViewModel {
  const MetricViewModel({
    required this.title,
    required this.value,
    required this.unit,
    required this.iconCode,
    this.trend,
    this.progress,
  });
  final String title;
  final String value;
  final String unit;
  final String iconCode;
  final String? trend;
  final double? progress;
  MetricViewModel copyWith({
    String? title,
    String? value,
    String? unit,
    String? iconCode,
    String? trend,
    double? progress,
  }) {
    return MetricViewModel(
      title: title ?? this.title,
      value: value ?? this.value,
      unit: unit ?? this.unit,
      iconCode: iconCode ?? this.iconCode,
      trend: trend ?? this.trend,
      progress: progress ?? this.progress,
    );
  }
}
