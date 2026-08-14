import 'daily_trend_view_model.dart';

class WeeklyTrendViewModel {
  const WeeklyTrendViewModel({required this.title, required this.dataPoints});
  final String title;
  final List<DailyTrendViewModel> dataPoints;
}
