import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/health/data/datasources/health_data_source.dart';
import 'package:nutriai_os/features/health/data/repositories/health_repository_impl.dart';
import 'package:nutriai_os/features/health/domain/entities/health_activity.dart';

void main() {
  group('HealthRepositoryImpl Tests', () {
    test(
        'getDailySummary when permission is granted returns steps and calories',
        () async {
      final mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.granted,
        mockSteps: 7500,
        mockCalories: 350.0,
      );
      final repository = HealthRepositoryImpl(dataSource: mockDataSource);

      final summary = await repository.getDailySummary(DateTime.now());

      expect(summary.permissionStatus, equals(HealthPermissionStatus.granted));
      expect(summary.steps, equals(7500));
      expect(summary.activeCalories, equals(350.0));
      expect(summary.source, equals('Health Connect'));
    });

    test('getDailySummary when permission is denied returns 0 metrics',
        () async {
      final mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.denied,
        mockSteps: 7500,
        mockCalories: 350.0,
      );
      final repository = HealthRepositoryImpl(dataSource: mockDataSource);

      final summary = await repository.getDailySummary(DateTime.now());

      expect(summary.permissionStatus, equals(HealthPermissionStatus.denied));
      expect(summary.steps, equals(0));
      expect(summary.activeCalories, equals(0.0));
    });

    test('getDailySummary when platform is unsupported handles gracefully',
        () async {
      final mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.unsupported,
        platformType: HealthPlatformType.unsupported,
      );
      final repository = HealthRepositoryImpl(dataSource: mockDataSource);

      final summary = await repository.getDailySummary(DateTime.now());

      expect(
        summary.permissionStatus,
        equals(HealthPermissionStatus.unsupported),
      );
      expect(
        summary.platformType,
        equals(HealthPlatformType.unsupported),
      );
      expect(summary.steps, equals(0));
    });
  });
}
