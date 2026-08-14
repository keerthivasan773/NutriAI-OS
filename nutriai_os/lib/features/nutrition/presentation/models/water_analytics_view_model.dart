import 'daily_trend_view_model.dart';

class WaterAnalyticsViewModel {
  const WaterAnalyticsViewModel({
    required this.dailyLogs,
    required this.dailyGoal,
  });
  final List<DailyTrendViewModel> dailyLogs;
  final double dailyGoal;
}
