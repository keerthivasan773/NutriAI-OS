import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/health/data/datasources/health_data_source.dart';
import 'package:nutriai_os/features/health/data/repositories/health_repository_impl.dart';
import 'package:nutriai_os/features/health/domain/entities/health_activity.dart';
import 'package:nutriai_os/features/health/domain/usecases/get_active_calories.dart';
import 'package:nutriai_os/features/health/domain/usecases/get_daily_steps.dart';
import 'package:nutriai_os/features/health/domain/usecases/get_health_permissions.dart';
import 'package:nutriai_os/features/health/domain/usecases/request_health_permissions.dart';

void main() {
  group('Health UseCases Tests', () {
    late MockHealthDataSourceImpl mockDataSource;
    late HealthRepositoryImpl repository;

    setUp(() {
      mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.granted,
        mockSteps: 10000,
        mockCalories: 500.0,
      );
      repository = HealthRepositoryImpl(dataSource: mockDataSource);
    });

    test('GetHealthPermissions returns current permission status', () async {
      final usecase = GetHealthPermissions(repository);
      final status = await usecase();
      expect(status, equals(HealthPermissionStatus.granted));
    });

    test('RequestHealthPermissions requests and grants permissions', () async {
      final usecase = RequestHealthPermissions(repository);
      final status = await usecase();
      expect(status, equals(HealthPermissionStatus.granted));
    });

    test('GetDailySteps returns step count for requested date', () async {
      final usecase = GetDailySteps(repository);
      final steps = await usecase(DateTime.now());
      expect(steps, equals(10000));
    });

    test('GetActiveCalories returns active energy for requested date',
        () async {
      final usecase = GetActiveCalories(repository);
      final calories = await usecase(DateTime.now());
      expect(calories, equals(500.0));
    });
  });
}
