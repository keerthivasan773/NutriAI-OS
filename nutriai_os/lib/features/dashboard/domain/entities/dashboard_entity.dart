import 'package:equatable/equatable.dart';
import 'daily_progress_entity.dart';
import 'metric_entity.dart';
import 'goal_entity.dart';
import 'weekly_summary_entity.dart';

class DashboardEntity extends Equatable {
  const DashboardEntity({
    required this.userName,
    required this.avatarUrl,
    this.dailyProgress,
    required this.metrics,
    required this.goals,
    required this.weeklySummary,
  });
  final String userName;
  final String avatarUrl;
  final DailyProgressEntity? dailyProgress;
  final List<MetricEntity> metrics;
  final List<GoalEntity> goals;
  final WeeklySummaryEntity weeklySummary;

  @override
  List<Object?> get props => [
        userName,
        avatarUrl,
        dailyProgress,
        metrics,
        goals,
        weeklySummary,
      ];
}
