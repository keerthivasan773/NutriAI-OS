import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/health/data/datasources/health_data_source.dart';
import 'package:nutriai_os/features/health/data/repositories/health_repository_impl.dart';
import 'package:nutriai_os/features/health/domain/entities/health_activity.dart';
import 'package:nutriai_os/features/health/presentation/health_controller.dart';

void main() {
  group('HealthController Tests', () {
    test('loadDailySummary updates state with fetched health summary',
        () async {
      final mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.granted,
        mockSteps: 9200,
        mockCalories: 480.0,
      );
      final repository = HealthRepositoryImpl(dataSource: mockDataSource);
      final controller = HealthController(repository);

      await controller.loadDailySummary();

      final state = controller.state;
      expect(state.isLoading, isFalse);
      expect(state.summary.steps, equals(9200));
      expect(state.summary.activeCalories, equals(480.0));
      expect(
        state.summary.permissionStatus,
        equals(HealthPermissionStatus.granted),
      );
    });

    test('requestPermissions triggers permission flow and reloads summary',
        () async {
      final mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.notDetermined,
        mockSteps: 5000,
        mockCalories: 250.0,
      );
      final repository = HealthRepositoryImpl(dataSource: mockDataSource);
      final controller = HealthController(repository);

      await controller.requestPermissions();

      final state = controller.state;
      expect(
        state.summary.permissionStatus,
        equals(HealthPermissionStatus.granted),
      );
      expect(state.summary.steps, equals(5000));
    });
  });
}
