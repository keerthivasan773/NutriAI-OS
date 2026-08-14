import '../../domain/entities/health_activity.dart';
import '../../domain/repositories/health_repository.dart';
import '../datasources/health_data_source.dart';

class HealthRepositoryImpl implements HealthRepository {
  HealthRepositoryImpl({required HealthDataSource dataSource})
      : _dataSource = dataSource;

  final HealthDataSource _dataSource;
  HealthActivitySummary? _cachedSummary;

  @override
  Future<HealthPermissionStatus> getPermissionStatus() {
    return _dataSource.getPermissionStatus();
  }

  @override
  Future<HealthPermissionStatus> requestPermissions() {
    return _dataSource.requestPermissions();
  }

  @override
  Future<int> getSteps({
    required DateTime startDate,
    required DateTime endDate,
  }) {
    return _dataSource.getSteps(startDate: startDate, endDate: endDate);
  }

  @override
  Future<double> getActiveCalories({
    required DateTime startDate,
    required DateTime endDate,
  }) {
    return _dataSource.getActiveCalories(
      startDate: startDate,
      endDate: endDate,
    );
  }

  @override
  Future<HealthActivitySummary> getDailySummary(DateTime date) async {
    final status = await getPermissionStatus();
    final platform = _dataSource.getPlatformType();

    final startOfDay = DateTime(date.year, date.month, date.day);
    final endOfDay = DateTime(date.year, date.month, date.day, 23, 59, 59);

    if (status != HealthPermissionStatus.granted) {
      if (_cachedSummary != null &&
          _cachedSummary!.date.year == date.year &&
          _cachedSummary!.date.month == date.month &&
          _cachedSummary!.date.day == date.day) {
        return _cachedSummary!;
      }

      return HealthActivitySummary(
        date: date,
        steps: 0,
        activeCalories: 0.0,
        source: platform == HealthPlatformType.androidHealthConnect
            ? 'Health Connect'
            : (platform == HealthPlatformType.iosHealthKit
                ? 'HealthKit'
                : 'Unsupported'),
        permissionStatus: status,
        platformType: platform,
      );
    }

    final steps = await getSteps(startDate: startOfDay, endDate: endOfDay);
    final calories =
        await getActiveCalories(startDate: startOfDay, endDate: endOfDay);

    final summary = HealthActivitySummary(
      date: date,
      steps: steps,
      activeCalories: calories,
      source: platform == HealthPlatformType.androidHealthConnect
          ? 'Health Connect'
          : (platform == HealthPlatformType.iosHealthKit
              ? 'HealthKit'
              : 'Unsupported'),
      permissionStatus: status,
      platformType: platform,
    );

    _cachedSummary = summary;
    return summary;
  }
}
