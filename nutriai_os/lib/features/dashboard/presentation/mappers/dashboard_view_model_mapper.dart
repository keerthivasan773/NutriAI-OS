import '../../domain/entities/daily_progress_entity.dart';
import '../../domain/entities/dashboard_entity.dart';
import '../../domain/entities/metric_entity.dart';
import '../../domain/entities/goal_entity.dart';
import '../../domain/entities/weekly_summary_entity.dart';
import '../models/daily_progress_view_model.dart';
import '../models/greeting_view_model.dart';
import '../models/metric_view_model.dart';
import '../models/goal_view_model.dart';
import '../models/weekly_summary_view_model.dart';
import '../controllers/dashboard_state.dart';

class DashboardViewModelMapper {
  static DashboardViewModel mapToViewModel(DashboardEntity entity) {
    return DashboardViewModel(
      greeting: _mapGreeting(entity),
      dailyProgress: entity.dailyProgress != null
          ? _mapDailyProgress(entity.dailyProgress!)
          : null,
      metrics: entity.metrics.map(_mapMetric).toList(),
      goals: entity.goals.map(_mapGoal).toList(),
      weeklySummary: _mapSummary(entity.weeklySummary),
    );
  }

  static DailyProgressViewModel _mapDailyProgress(DailyProgressEntity entity) {
    return DailyProgressViewModel(
      caloriesConsumed: entity.caloriesConsumed,
      caloriesGoal: entity.caloriesGoal,
    );
  }

  static GreetingViewModel _mapGreeting(DashboardEntity entity) {
    // Generate greeting text (e.g. Good morning based on time, but simplified here per constraint)
    return GreetingViewModel(
      greeting: 'Good morning,',
      userName: entity.userName,
      avatarUrl: entity.avatarUrl,
    );
  }

  static MetricViewModel _mapMetric(MetricEntity entity) {
    final progress = entity.limit != null && entity.limit! > 0
        ? entity.value / entity.limit!
        : null;

    return MetricViewModel(
      title: entity.title,
      value: _formatValue(entity.value),
      unit: entity.unit,
      iconCode: entity.iconCode,
      trend: entity.trend,
      progress: progress,
    );
  }

  static String _formatValue(double value) {
    if (value == value.toInt()) return value.toInt().toString();
    return value.toStringAsFixed(1);
  }

  static GoalViewModel _mapGoal(GoalEntity entity) {
    return GoalViewModel(
      title: entity.title,
      subtitle: entity.subtitle,
      isCompleted: entity.isCompleted,
    );
  }

  static WeeklySummaryViewModel _mapSummary(WeeklySummaryEntity entity) {
    return WeeklySummaryViewModel(summaryText: entity.summaryText);
  }
}
