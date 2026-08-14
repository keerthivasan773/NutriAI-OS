import 'daily_trend_view_model.dart';
import 'weekly_trend_view_model.dart';
import 'macro_distribution_view_model.dart';
import 'water_analytics_view_model.dart';
import 'goal_completion_view_model.dart';
import 'nutrition_insight_view_model.dart';

class AnalyticsDummyData {
  static final now = DateTime.now();

  static final calorieTrend = WeeklyTrendViewModel(
    title: 'Calories',
    dataPoints: [
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 6)),
        value: 2100,
      ),
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 5)),
        value: 1950,
      ),
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 4)),
        value: 2200,
      ),
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 3)),
        value: 2050,
      ),
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 2)),
        value: 2500,
      ),
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 1)),
        value: 1800,
      ),
      DailyTrendViewModel(date: now, value: 2150),
    ],
  );

  static const macroDistribution = MacroDistributionViewModel(
    proteinPercentage: 35,
    carbsPercentage: 45,
    fatPercentage: 20,
  );

  static final waterAnalytics = WaterAnalyticsViewModel(
    dailyGoal: 2.5,
    dailyLogs: [
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 6)),
        value: 2.0,
      ),
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 5)),
        value: 2.5,
      ),
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 4)),
        value: 1.5,
      ),
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 3)),
        value: 3.0,
      ),
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 2)),
        value: 2.5,
      ),
      DailyTrendViewModel(
        date: now.subtract(const Duration(days: 1)),
        value: 2.0,
      ),
      DailyTrendViewModel(date: now, value: 2.8),
    ],
  );

  static const goals = [
    GoalCompletionViewModel(goalName: 'Calories', daysHit: 5, totalDays: 7),
    GoalCompletionViewModel(goalName: 'Protein', daysHit: 6, totalDays: 7),
    GoalCompletionViewModel(goalName: 'Water', daysHit: 4, totalDays: 7),
  ];

  static const insights = [
    NutritionInsightViewModel(
      title: 'Protein Consistency',
      description: 'You hit your protein goal 6 out of 7 days this week!',
      icon: 'star',
      severity: 2,
      category: 'Macro',
    ),
    NutritionInsightViewModel(
      title: 'Hydration Alert',
      description:
          'You missed your water goal on 3 days. Try keeping a bottle nearby.',
      icon: 'water_drop',
      severity: 1,
      category: 'Water',
    ),
  ];
}
