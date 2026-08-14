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
      value: '7.5',
      unit: 'hrs',
      iconCode: 'bedtime',
      trend: '+30m',
    ),
    MetricViewModel(
      title: 'Steps',
      value: '6,430',
      unit: 'steps',
      iconCode: 'directions_walk',
      progress: 0.8,
    ),
    MetricViewModel(
      title: 'Active',
      value: '45',
      unit: 'min',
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
