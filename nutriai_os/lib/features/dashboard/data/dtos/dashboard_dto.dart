class MetricDTO {
  const MetricDTO({
    required this.title,
    required this.value,
    required this.unit,
    required this.iconCode,
    this.trend,
    this.limit,
  });
  final String title;
  final double value;
  final String unit;
  final String iconCode;
  final String? trend;
  final double? limit;
}

class GoalDTO {
  const GoalDTO({
    required this.title,
    required this.subtitle,
    required this.isCompleted,
  });
  final String title;
  final String subtitle;
  final bool isCompleted;
}

class WeeklySummaryDTO {
  const WeeklySummaryDTO({required this.summaryText});
  final String summaryText;
}

class DashboardDTO {
  const DashboardDTO({
    required this.userName,
    required this.avatarUrl,
    required this.metrics,
    required this.goals,
    required this.weeklySummary,
  });
  final String userName;
  final String avatarUrl;
  final List<MetricDTO> metrics;
  final List<GoalDTO> goals;
  final WeeklySummaryDTO weeklySummary;
}
