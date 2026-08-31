import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nutriai_os/features/dashboard/presentation/screens/dashboard_screen.dart';
import 'package:nutriai_os/features/dashboard/presentation/providers/dashboard_providers.dart';
import 'package:nutriai_os/features/dashboard/presentation/controllers/dashboard_state.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/daily_progress_view_model.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/greeting_view_model.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/weekly_summary_view_model.dart';
import 'package:nutriai_os/features/dashboard/presentation/components/dashboard_skeleton.dart';
import 'package:nutriai_os/features/dashboard/presentation/components/dashboard_empty_state.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/features/dashboard/presentation/controllers/dashboard_controller.dart';
import 'package:nutriai_os/features/dashboard/application/usecases/get_dashboard_usecase.dart';
import 'package:nutriai_os/features/dashboard/application/usecases/refresh_dashboard_usecase.dart';

class MockGetDashboardUseCase extends Mock implements GetDashboardUseCase {}

class MockRefreshDashboardUseCase extends Mock
    implements RefreshDashboardUseCase {}

void main() {
  Widget createWidgetUnderTest(DashboardState mockedState) {
    return ProviderScope(
      overrides: [
        dashboardControllerProvider.overrideWith((ref) {
          // A dummy notifier that just holds the mocked state
          return DummyDashboardController(mockedState);
        }),
      ],
      child: const MaterialApp(home: DashboardScreen()),
    );
  }

  group('DashboardScreen States', () {
    testWidgets('renders DashboardSkeleton when Initial', (tester) async {
      await tester.pumpWidget(
        createWidgetUnderTest(const DashboardState.initial()),
      );
      expect(find.byType(DashboardSkeleton), findsOneWidget);
    });

    testWidgets('renders DashboardSkeleton when Loading', (tester) async {
      await tester.pumpWidget(
        createWidgetUnderTest(const DashboardState.loading()),
      );
      expect(find.byType(DashboardSkeleton), findsOneWidget);
    });

    testWidgets('renders DashboardEmptyState when Empty', (tester) async {
      await tester.pumpWidget(
        createWidgetUnderTest(const DashboardState.empty()),
      );
      expect(find.byType(DashboardEmptyState), findsOneWidget);
    });

    testWidgets('renders ErrorState when Error', (tester) async {
      await tester.pumpWidget(
        createWidgetUnderTest(
          const DashboardState.error(ServerException('Test Error')),
        ),
      );
      expect(find.text('Test Error'), findsOneWidget);
    });

    testWidgets('renders content when Loaded', (tester) async {
      const vm = DashboardViewModel(
        greeting: GreetingViewModel(
          greeting: 'Hi',
          userName: 'Alex',
          avatarUrl: '',
        ),
        dailyProgress: DailyProgressViewModel(
          caloriesConsumed: 1500,
          caloriesGoal: 2000,
        ),
        metrics: [],
        goals: [],
        weeklySummary: WeeklySummaryViewModel(summaryText: 'Summary'),
      );
      await tester.pumpWidget(
        createWidgetUnderTest(const DashboardState.loaded(vm)),
      );
      expect(find.text('Alex'), findsOneWidget);
      expect(find.text('Daily Progress'), findsOneWidget);
      expect(find.text('1500 / 2000'), findsOneWidget);
    });

    testWidgets('renders content when Refreshing', (tester) async {
      const vm = DashboardViewModel(
        greeting: GreetingViewModel(
          greeting: 'Hi',
          userName: 'RefreshingUser',
          avatarUrl: '',
        ),
        metrics: [],
        goals: [],
        weeklySummary: WeeklySummaryViewModel(summaryText: 'Summary'),
      );
      await tester.pumpWidget(
        createWidgetUnderTest(const DashboardState.refreshing(vm)),
      );
      expect(find.text('RefreshingUser'), findsOneWidget);
    });
  });
}

class DummyDashboardController extends DashboardController {
  DummyDashboardController(DashboardState initialState)
      : super(
          getDashboardUseCase: MockGetDashboardUseCase(),
          refreshDashboardUseCase: MockRefreshDashboardUseCase(),
        ) {
    state = initialState;
  }
}
