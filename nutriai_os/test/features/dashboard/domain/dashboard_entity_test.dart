import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/dashboard/domain/entities/daily_progress_entity.dart';
import 'package:nutriai_os/features/dashboard/domain/entities/dashboard_entity.dart';
import 'package:nutriai_os/features/dashboard/domain/entities/metric_entity.dart';
import 'package:nutriai_os/features/dashboard/domain/entities/weekly_summary_entity.dart';

void main() {
  group('DashboardEntity', () {
    test('supports value equality', () {
      const metric1 = MetricEntity(
        title: 'Water',
        value: 1.5,
        unit: 'L',
        iconCode: 'water_drop',
      );
      const metric2 = MetricEntity(
        title: 'Water',
        value: 1.5,
        unit: 'L',
        iconCode: 'water_drop',
      );
      const summary = WeeklySummaryEntity(summaryText: 'Test');
      const progress1 = DailyProgressEntity(caloriesConsumed: 1200, caloriesGoal: 2000);
      const progress2 = DailyProgressEntity(caloriesConsumed: 1200, caloriesGoal: 2000);

      const entity1 = DashboardEntity(
        userName: 'Alex',
        avatarUrl: 'url',
        dailyProgress: progress1,
        metrics: [metric1],
        goals: [],
        weeklySummary: summary,
      );
      const entity2 = DashboardEntity(
        userName: 'Alex',
        avatarUrl: 'url',
        dailyProgress: progress2,
        metrics: [metric2],
        goals: [],
        weeklySummary: summary,
      );

      expect(entity1, equals(entity2));
    });
  });
}
