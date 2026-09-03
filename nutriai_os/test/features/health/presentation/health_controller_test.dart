import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/health/data/datasources/health_data_source.dart';
import 'package:nutriai_os/features/health/data/repositories/health_repository_impl.dart';
import 'package:nutriai_os/features/health/domain/entities/health_activity.dart';
import 'package:nutriai_os/features/health/domain/repositories/health_repository.dart';
import 'package:nutriai_os/features/health/presentation/health_controller.dart';

class FailingHealthRepository implements HealthRepository {
  bool shouldFail = true;

  @override
  Future<HealthPermissionStatus> getPermissionStatus() async {
    if (shouldFail) throw Exception('Device HealthConnect Error');
    return HealthPermissionStatus.granted;
  }

  @override
  Future<HealthPermissionStatus> requestPermissions() async {
    if (shouldFail) throw Exception('Permission Request Failed');
    return HealthPermissionStatus.granted;
  }

  @override
  Future<int> getSteps({required DateTime startDate, required DateTime endDate}) async {
    if (shouldFail) throw Exception('Failed steps query');
    return 1000;
  }

  @override
  Future<double> getActiveCalories({required DateTime startDate, required DateTime endDate}) async {
    if (shouldFail) throw Exception('Failed calories query');
    return 50.0;
  }

  @override
  Future<HealthActivitySummary> getDailySummary(DateTime date) async {
    if (shouldFail) throw Exception('Device HealthConnect Error');
    return HealthActivitySummary(
      date: date,
      steps: 1000,
      activeCalories: 50.0,
      source: 'HealthConnect',
      permissionStatus: HealthPermissionStatus.granted,
      platformType: HealthPlatformType.androidHealthConnect,
    );
  }
}

void main() {
  group('HealthController Tests', () {
    test('loadDailySummary - granted with live data', () async {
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

    test('loadDailySummary - granted with zero data', () async {
      final mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.granted,
        mockSteps: 0,
        mockCalories: 0.0,
      );
      final repository = HealthRepositoryImpl(dataSource: mockDataSource);
      final controller = HealthController(repository);

      await controller.loadDailySummary();

      final state = controller.state;
      expect(state.isLoading, isFalse);
      expect(state.summary.steps, equals(0));
      expect(state.summary.activeCalories, equals(0.0));
      expect(
        state.summary.permissionStatus,
        equals(HealthPermissionStatus.granted),
      );
    });

    test('loadDailySummary - denied state', () async {
      final mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.denied,
      );
      final repository = HealthRepositoryImpl(dataSource: mockDataSource);
      final controller = HealthController(repository);

      await controller.loadDailySummary();

      final state = controller.state;
      expect(state.isLoading, isFalse);
      expect(state.summary.steps, equals(0));
      expect(state.summary.activeCalories, equals(0.0));
      expect(
        state.summary.permissionStatus,
        equals(HealthPermissionStatus.denied),
      );
    });

    test('loadDailySummary - notDetermined state', () async {
      final mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.notDetermined,
      );
      final repository = HealthRepositoryImpl(dataSource: mockDataSource);
      final controller = HealthController(repository);

      await controller.loadDailySummary();

      final state = controller.state;
      expect(state.isLoading, isFalse);
      expect(state.summary.steps, equals(0));
      expect(
        state.summary.permissionStatus,
        equals(HealthPermissionStatus.notDetermined),
      );
    });

    test('loadDailySummary - unsupported state', () async {
      final mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.unsupported,
      );
      final repository = HealthRepositoryImpl(dataSource: mockDataSource);
      final controller = HealthController(repository);

      await controller.loadDailySummary();

      final state = controller.state;
      expect(state.isLoading, isFalse);
      expect(state.summary.steps, equals(0));
      expect(
        state.summary.permissionStatus,
        equals(HealthPermissionStatus.unsupported),
      );
    });

    test('loadDailySummary - exception and retry flow', () async {
      final failingRepo = FailingHealthRepository();
      final controller = HealthController(failingRepo);

      await controller.loadDailySummary();

      expect(controller.state.errorMessage, contains('Device HealthConnect Error'));

      // Retry after resolving failure
      failingRepo.shouldFail = false;
      await controller.loadDailySummary();

      expect(controller.state.errorMessage, isNull);
      expect(controller.state.summary.steps, equals(1000));
    });

    test('requestPermissions - grants permissions and reloads', () async {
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
