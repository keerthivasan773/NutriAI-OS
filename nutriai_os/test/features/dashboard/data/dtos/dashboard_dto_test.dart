import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/dashboard/data/dtos/dashboard_dto.dart';

void main() {
  group('DashboardDTO Deserialization Tests', () {
    test('correctly parses wrapped production backend envelope structure', () {
      final json = {
        'data': {
          'userName': 'Jane Doe',
          'avatarUrl': 'https://example.com/jane.png',
          'dailyProgress': {
            'caloriesConsumed': 1550.0,
            'caloriesGoal': 2200.0,
          },
          'metrics': [
            {
              'title': 'Water',
              'value': 2.1,
              'unit': 'L',
              'iconCode': 'water_drop',
              'limit': 3.0,
            },
            {
              'title': 'Sleep',
              'value': 8.0,
              'unit': 'hrs',
              'iconCode': 'bedtime',
              'trend': '+45m',
            },
          ],
          'goals': [
            {
              'title': 'Walk 10k steps',
              'subtitle': '2,000 steps remaining',
              'isCompleted': false,
            },
            {
              'title': 'Morning yoga',
              'subtitle': 'Completed 20min',
              'isCompleted': true,
            },
          ],
          'weeklySummary': {
            'summaryText': 'You are on track with your goals this week!',
          },
        },
      };

      final dto = DashboardDTO.fromJson(json);

      expect(dto.userName, 'Jane Doe');
      expect(dto.avatarUrl, 'https://example.com/jane.png');
      expect(dto.dailyProgress, isNotNull);
      expect(dto.dailyProgress!.caloriesConsumed, 1550.0);
      expect(dto.dailyProgress!.caloriesGoal, 2200.0);
      expect(dto.metrics.length, 2);
      expect(dto.metrics[0].title, 'Water');
      expect(dto.metrics[0].value, 2.1);
      expect(dto.metrics[0].limit, 3.0);
      expect(dto.metrics[1].trend, '+45m');
      expect(dto.goals.length, 2);
      expect(dto.goals[0].isCompleted, false);
      expect(dto.goals[1].isCompleted, true);
      expect(
        dto.weeklySummary.summaryText,
        'You are on track with your goals this week!',
      );
    });

    test('correctly parses flat JSON structure', () {
      final json = {
        'name': 'Alex',
        'avatar_url': 'https://example.com/alex.jpg',
        'caloriesConsumed': 1200,
        'caloriesGoal': 2000,
        'metrics': <dynamic>[],
        'goals': <dynamic>[],
        'weeklySummary': 'Keep going strong!',
      };

      final dto = DashboardDTO.fromJson(json);

      expect(dto.userName, 'Alex');
      expect(dto.avatarUrl, 'https://example.com/alex.jpg');
      expect(dto.dailyProgress?.caloriesConsumed, 1200.0);
      expect(dto.dailyProgress?.caloriesGoal, 2000.0);
      expect(dto.metrics, isEmpty);
      expect(dto.goals, isEmpty);
      expect(dto.weeklySummary.summaryText, 'Keep going strong!');
    });

    test('handles missing and null optional fields safely without throwing', () {
      final json = <String, dynamic>{};

      final dto = DashboardDTO.fromJson(json);

      expect(dto.userName, '');
      expect(dto.avatarUrl, '');
      expect(dto.dailyProgress, isNull);
      expect(dto.metrics, isEmpty);
      expect(dto.goals, isEmpty);
      expect(dto.weeklySummary.summaryText, '');
    });

    test('toJson serialization produces expected map structure', () {
      const dto = DashboardDTO(
        userName: 'Alex',
        avatarUrl: 'https://avatar.url',
        dailyProgress: DailyProgressDTO(
          caloriesConsumed: 1400,
          caloriesGoal: 2000,
        ),
        metrics: [
          MetricDTO(
            title: 'Water',
            value: 2.0,
            unit: 'L',
            iconCode: 'water_drop',
          ),
        ],
        goals: [
          GoalDTO(
            title: 'Goal 1',
            subtitle: 'Sub 1',
            isCompleted: true,
          ),
        ],
        weeklySummary: WeeklySummaryDTO(summaryText: 'Summary test'),
      );

      final map = dto.toJson();

      expect(map['userName'], 'Alex');
      expect(map['avatarUrl'], 'https://avatar.url');
      expect(map['dailyProgress']['caloriesConsumed'], 1400.0);
      expect((map['metrics'] as List).length, 1);
      expect((map['goals'] as List).length, 1);
      expect(map['weeklySummary']['summaryText'], 'Summary test');
    });
  });
}
