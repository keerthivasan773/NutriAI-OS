import '../dtos/dashboard_dto.dart';
import '../../domain/entities/daily_progress_entity.dart';
import '../../domain/entities/dashboard_entity.dart';
import '../../domain/entities/metric_entity.dart';
import '../../domain/entities/goal_entity.dart';
import '../../domain/entities/weekly_summary_entity.dart';

class DashboardMapper {
  static DashboardEntity toEntity(DashboardDTO dto) {
    return DashboardEntity(
      userName: dto.userName,
      avatarUrl: dto.avatarUrl,
      dailyProgress: dto.dailyProgress != null
          ? _dailyProgressToEntity(dto.dailyProgress!)
          : null,
      metrics: dto.metrics.map((m) => _metricToEntity(m)).toList(),
      goals: dto.goals.map((g) => _goalToEntity(g)).toList(),
      weeklySummary: _summaryToEntity(dto.weeklySummary),
    );
  }

  static DailyProgressEntity _dailyProgressToEntity(DailyProgressDTO dto) {
    return DailyProgressEntity(
      caloriesConsumed: dto.caloriesConsumed,
      caloriesGoal: dto.caloriesGoal,
    );
  }

  static MetricEntity _metricToEntity(MetricDTO dto) {
    return MetricEntity(
      title: dto.title,
      value: dto.value,
      unit: dto.unit,
      iconCode: dto.iconCode,
      trend: dto.trend,
      limit: dto.limit,
    );
  }

  static GoalEntity _goalToEntity(GoalDTO dto) {
    return GoalEntity(
      title: dto.title,
      subtitle: dto.subtitle,
      isCompleted: dto.isCompleted,
    );
  }

  static WeeklySummaryEntity _summaryToEntity(WeeklySummaryDTO dto) {
    return WeeklySummaryEntity(summaryText: dto.summaryText);
  }
}
