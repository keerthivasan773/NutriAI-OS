import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/dashboard/data/dtos/dashboard_dto.dart';
import 'package:nutriai_os/features/dashboard/data/mappers/dashboard_mapper.dart';

void main() {
  group('DashboardMapper', () {
    test('should map DashboardDTO to DashboardEntity correctly', () {
      const dto = DashboardDTO(
        userName: 'Alex',
        avatarUrl: 'url',
        dailyProgress: DailyProgressDTO(
          caloriesConsumed: 1650,
          caloriesGoal: 2200,
        ),
        metrics: [
          MetricDTO(
            title: 'Water',
            value: 2.0,
            unit: 'L',
            iconCode: 'water_drop',
          ),
        ],
        goals: [],
        weeklySummary: WeeklySummaryDTO(summaryText: 'Great job'),
      );

      final entity = DashboardMapper.toEntity(dto);

      expect(entity.userName, 'Alex');
      expect(entity.dailyProgress, isNotNull);
      expect(entity.dailyProgress!.caloriesConsumed, 1650.0);
      expect(entity.dailyProgress!.caloriesGoal, 2200.0);
      expect(entity.metrics.first.value, 2.0);
      expect(entity.weeklySummary.summaryText, 'Great job');
    });

    test('should handle null dailyProgress when mapping to entity', () {
      const dto = DashboardDTO(
        userName: 'Alex',
        avatarUrl: 'url',
        metrics: [],
        goals: [],
        weeklySummary: WeeklySummaryDTO(summaryText: 'Great job'),
      );

      final entity = DashboardMapper.toEntity(dto);

      expect(entity.dailyProgress, isNull);
    });
  });
}
