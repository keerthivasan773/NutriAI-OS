import '../entities/health_activity.dart';

abstract class HealthRepository {
  Future<HealthPermissionStatus> getPermissionStatus();
  Future<HealthPermissionStatus> requestPermissions();
  Future<int> getSteps({
    required DateTime startDate,
    required DateTime endDate,
  });
  Future<double> getActiveCalories({
    required DateTime startDate,
    required DateTime endDate,
  });
  Future<HealthActivitySummary> getDailySummary(DateTime date);
}
