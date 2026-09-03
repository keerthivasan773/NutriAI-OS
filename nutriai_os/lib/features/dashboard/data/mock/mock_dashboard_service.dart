import '../dtos/dashboard_dto.dart';

class MockDashboardService {
  Future<DashboardDTO> fetchDashboard() async {
    await Future.delayed(const Duration(seconds: 1));

    // Simulate success
    return const DashboardDTO(
      userName: 'Alex',
      avatarUrl: 'https://i.pravatar.cc/150?u=a042581f4e29026704d',
      dailyProgress: DailyProgressDTO(
        caloriesConsumed: 1200,
        caloriesGoal: 2000,
      ),
      metrics: [
        MetricDTO(
          title: 'Water',
          value: 1.5,
          unit: 'L',
          iconCode: 'water_drop',
          limit: 2.5,
        ),
        MetricDTO(
          title: 'Sleep',
          value: 0,
          unit: 'hrs',
          iconCode: 'bedtime',
          trend: 'Sleep tracking unavailable',
        ),
        MetricDTO(
          title: 'Steps',
          value: 0,
          unit: 'steps',
          iconCode: 'directions_walk',
          limit: 10000,
        ),
        MetricDTO(
          title: 'Active',
          value: 0,
          unit: 'kcal',
          iconCode: 'local_fire_department',
        ),
      ],
      goals: [
        GoalDTO(
          title: 'Hit 10k Steps',
          subtitle: '3,570 steps remaining',
          isCompleted: false,
        ),
        GoalDTO(
          title: 'Morning Run',
          subtitle: 'Completed 5km',
          isCompleted: true,
        ),
        GoalDTO(
          title: 'Drink 2.5L Water',
          subtitle: '1.0L remaining',
          isCompleted: false,
        ),
      ],
      weeklySummary: WeeklySummaryDTO(
        summaryText:
            "Great job this week! You've hit your calorie targets 4 out of 5 days.",
      ),
    );
  }
}
