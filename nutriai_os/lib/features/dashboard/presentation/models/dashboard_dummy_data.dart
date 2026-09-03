import 'greeting_view_model.dart';
import 'metric_view_model.dart';
import 'goal_view_model.dart';

class DashboardDummyData {
  static const GreetingViewModel greeting = GreetingViewModel(
    greeting: 'Good morning,',
    userName: 'Alex',
    avatarUrl: 'https://i.pravatar.cc/150?u=a042581f4e29026704d',
  );

  static const List<MetricViewModel> metrics = [
    MetricViewModel(
      title: 'Water',
      value: '1.5',
      unit: 'L',
      iconCode: 'water_drop',
      progress: 0.6,
    ),
    MetricViewModel(
      title: 'Sleep',
      value: '--',
      unit: 'hrs',
      iconCode: 'bedtime',
      trend: 'Sleep tracking unavailable',
    ),
    MetricViewModel(
      title: 'Steps',
      value: '0',
      unit: 'steps',
      iconCode: 'directions_walk',
      progress: 0.0,
    ),
    MetricViewModel(
      title: 'Active',
      value: '0.0',
      unit: 'kcal',
      iconCode: 'local_fire_department',
    ),
  ];

  static const List<GoalViewModel> goals = [
    GoalViewModel(
      title: 'Hit 10k Steps',
      subtitle: '3,570 steps remaining',
      isCompleted: false,
    ),
    GoalViewModel(
      title: 'Morning Run',
      subtitle: 'Completed 5km',
      isCompleted: true,
    ),
    GoalViewModel(
      title: 'Drink 2.5L Water',
      subtitle: '1.0L remaining',
      isCompleted: false,
    ),
  ];
}
