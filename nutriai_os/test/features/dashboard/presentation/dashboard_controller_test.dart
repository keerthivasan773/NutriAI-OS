import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/core/shared_kernel/domain/either.dart';
import 'package:nutriai_os/features/dashboard/presentation/controllers/dashboard_controller.dart';
import 'package:nutriai_os/features/dashboard/presentation/controllers/dashboard_state.dart';
import 'package:nutriai_os/features/dashboard/application/usecases/get_dashboard_usecase.dart';
import 'package:nutriai_os/features/dashboard/application/usecases/refresh_dashboard_usecase.dart';
import 'package:nutriai_os/features/dashboard/domain/entities/dashboard_entity.dart';
import 'package:nutriai_os/features/dashboard/domain/entities/weekly_summary_entity.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';
import 'package:nutriai_os/core/shared_kernel/domain/use_case.dart';
import 'package:nutriai_os/features/dashboard/domain/entities/metric_entity.dart';

class MockGetDashboardUseCase extends Mock implements GetDashboardUseCase {}

class MockRefreshDashboardUseCase extends Mock
    implements RefreshDashboardUseCase {}

void main() {
  setUpAll(() {
    registerFallbackValue(const NoParams());
  });

  late MockGetDashboardUseCase mockGetUseCase;
  late MockRefreshDashboardUseCase mockRefreshUseCase;
  late DashboardController controller;

  const tDashboardEntityEmpty = DashboardEntity(
    userName: 'Test',
    avatarUrl: 'url',
    metrics: [],
    goals: [],
    weeklySummary: WeeklySummaryEntity(summaryText: 'text'),
  );

  const tDashboardEntityLoaded = DashboardEntity(
    userName: 'Test',
    avatarUrl: 'url',
    metrics: [MetricEntity(title: 'T', value: 1.0, unit: 'u', iconCode: 'i')],
    goals: [],
    weeklySummary: WeeklySummaryEntity(summaryText: 'text'),
  );

  setUp(() {
    mockGetUseCase = MockGetDashboardUseCase();
    mockRefreshUseCase = MockRefreshDashboardUseCase();

    controller = DashboardController(
      getDashboardUseCase: mockGetUseCase,
      refreshDashboardUseCase: mockRefreshUseCase,
    );
  });

  group('DashboardController', () {
    test('initial state is Initial', () {
      expect(controller.state, equals(const DashboardState.initial()));
    });

    test('load() emits [Loading, Loaded] when success', () async {
      when(
        () => mockGetUseCase(any()),
      ).thenAnswer(
        (_) async =>
            const Right<AppException, DashboardEntity>(tDashboardEntityLoaded),
      );

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          const DashboardState.loading(),
          isA<DashboardState>().having(
            (s) => s.maybeWhen(loaded: (_) => true, orElse: () => false),
            'is loaded',
            true,
          ),
        ]),
      );

      await controller.load();
      await future;
    });

    test('load() emits [Loading, Empty] when lists are empty', () async {
      when(
        () => mockGetUseCase(any()),
      ).thenAnswer(
        (_) async =>
            const Right<AppException, DashboardEntity>(tDashboardEntityEmpty),
      );

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          const DashboardState.loading(),
          const DashboardState.empty(),
        ]),
      );

      await controller.load();
      await future;
    });

    test('load() emits [Loading, Error] when failure', () async {
      const tError = ServerException('Error');
      when(() => mockGetUseCase(any())).thenAnswer(
        (_) async => const Left<AppException, DashboardEntity>(tError),
      );

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          const DashboardState.loading(),
          const DashboardState.error(tError),
        ]),
      );

      await controller.load();
      await future;
    });

    test('refresh() emits [Refreshing, Loaded] when previously loaded', () async {
      when(() => mockGetUseCase(any())).thenAnswer(
        (_) async =>
            const Right<AppException, DashboardEntity>(tDashboardEntityLoaded),
      );
      when(() => mockRefreshUseCase(any())).thenAnswer(
        (_) async =>
            const Right<AppException, DashboardEntity>(tDashboardEntityLoaded),
      );

      await controller.load();

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          isA<DashboardState>().having(
            (s) => s.maybeWhen(refreshing: (_) => true, orElse: () => false),
            'is refreshing',
            true,
          ),
          isA<DashboardState>().having(
            (s) => s.maybeWhen(loaded: (_) => true, orElse: () => false),
            'is loaded',
            true,
          ),
        ]),
      );

      await controller.refresh();
      await future;
    });
  });
}
