import 'package:freezed_annotation/freezed_annotation.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/daily_progress_view_model.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/greeting_view_model.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/metric_view_model.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/goal_view_model.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/weekly_summary_view_model.dart';

part 'dashboard_state.freezed.dart';

class DashboardViewModel {
  const DashboardViewModel({
    required this.greeting,
    this.dailyProgress,
    required this.metrics,
    required this.goals,
    required this.weeklySummary,
  });
  final GreetingViewModel greeting;
  final DailyProgressViewModel? dailyProgress;
  final List<MetricViewModel> metrics;
  final List<GoalViewModel> goals;
  final WeeklySummaryViewModel weeklySummary;
}

@freezed
class DashboardState with _$DashboardState {
  const factory DashboardState.initial() = _Initial;
  const factory DashboardState.loading() = _Loading;
  const factory DashboardState.loaded(DashboardViewModel data) = _Loaded;
  const factory DashboardState.refreshing(DashboardViewModel previousData) =
      _Refreshing;
  const factory DashboardState.empty() = _Empty;
  const factory DashboardState.error(AppException exception) = _Error;
}
