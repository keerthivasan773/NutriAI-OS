class MetricDTO {
  final String title;
  final double value;
  final String unit;
  final String iconCode;
  final String? trend;
  final double? limit;

  const MetricDTO({
    required this.title,
    required this.value,
    required this.unit,
    required this.iconCode,
    this.trend,
    this.limit,
  });
}

class GoalDTO {
  final String title;
  final String subtitle;
  final bool isCompleted;

  const GoalDTO({
    required this.title,
    required this.subtitle,
    required this.isCompleted,
  });
}

class WeeklySummaryDTO {
  final String summaryText;

  const WeeklySummaryDTO({required this.summaryText});
}

class DashboardDTO {
  final String userName;
  final String avatarUrl;
  final List<MetricDTO> metrics;
  final List<GoalDTO> goals;
  final WeeklySummaryDTO weeklySummary;

  const DashboardDTO({
    required this.userName,
    required this.avatarUrl,
    required this.metrics,
    required this.goals,
    required this.weeklySummary,
  });
}
