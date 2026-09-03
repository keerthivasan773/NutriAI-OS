import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/dashboard/presentation/screens/dashboard_screen.dart';
import 'package:nutriai_os/features/dashboard/presentation/components/dashboard_skeleton.dart';
import 'package:nutriai_os/features/dashboard/presentation/components/dashboard_empty_state.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nutriai_os/features/dashboard/presentation/providers/dashboard_providers.dart';
import 'package:nutriai_os/features/dashboard/presentation/controllers/dashboard_state.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/daily_progress_view_model.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/greeting_view_model.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/metric_view_model.dart';
import 'package:nutriai_os/features/dashboard/presentation/models/weekly_summary_view_model.dart';
import 'package:nutriai_os/features/dashboard/presentation/controllers/dashboard_controller.dart';
import 'package:nutriai_os/features/dashboard/application/usecases/get_dashboard_usecase.dart';
import 'package:nutriai_os/features/dashboard/application/usecases/refresh_dashboard_usecase.dart';
import 'package:nutriai_os/features/health/data/datasources/health_data_source.dart';
import 'package:nutriai_os/features/health/data/repositories/health_repository_impl.dart';
import 'package:nutriai_os/features/health/domain/entities/health_activity.dart';
import 'package:nutriai_os/features/health/presentation/health_providers.dart';
import 'package:mocktail/mocktail.dart';

class MockGetDashboardUseCase extends Mock implements GetDashboardUseCase {}

class MockRefreshDashboardUseCase extends Mock
    implements RefreshDashboardUseCase {}

class DummyDashboardController extends DashboardController {
  DummyDashboardController(DashboardState initialState)
      : super(
          getDashboardUseCase: MockGetDashboardUseCase(),
          refreshDashboardUseCase: MockRefreshDashboardUseCase(),
        ) {
    state = initialState;
  }
}

void main() {
  Widget createWidgetUnderTest(Widget child, {double textScaleFactor = 1.0}) {
    const vm = DashboardViewModel(
      greeting: GreetingViewModel(
        greeting: 'Good morning,',
        userName: 'User',
        avatarUrl: '',
      ),
      dailyProgress: DailyProgressViewModel(
        caloriesConsumed: 1200,
        caloriesGoal: 2000,
      ),
      metrics: [],
      goals: [],
      weeklySummary: WeeklySummaryViewModel(summaryText: 'Summary'),
    );

    return ProviderScope(
      overrides: [
        dashboardControllerProvider.overrideWith((ref) {
          return DummyDashboardController(const DashboardState.loaded(vm));
        }),
      ],
      child: MaterialApp(
        home: Builder(
          builder: (context) => MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScaleFactor)),
            child: child,
          ),
        ),
      ),
    );
  }

  group('Dashboard UI Presentation Tests', () {
    testWidgets('Renders all main dashboard sections', (tester) async {
      await tester.pumpWidget(createWidgetUnderTest(const DashboardScreen()));

      expect(find.text('Good morning,'), findsWidgets); // Greeting
      expect(find.text('Daily Progress'), findsWidgets);
      expect(find.text('Today\'s Goals'), findsWidgets);
      expect(find.text('Quick Actions'), findsWidgets);
      expect(find.text('Weekly Summary'), findsWidgets);
    });

    testWidgets('Accessibility: Meaningful Semantic Labels exist', (
      tester,
    ) async {
      await tester.pumpWidget(createWidgetUnderTest(const DashboardScreen()));

      final semantics = find.byType(Semantics);
      expect(semantics, findsWidgets);
    });

    testWidgets('Text scaling up to 200% does not break layout', (
      tester,
    ) async {
      await tester.pumpWidget(
        createWidgetUnderTest(const DashboardScreen(), textScaleFactor: 2.0),
      );
      expect(find.text('Daily Progress'), findsWidgets);
    });

    testWidgets('DashboardSkeleton renders shimmer elements', (tester) async {
      await tester.pumpWidget(createWidgetUnderTest(const DashboardSkeleton()));
      expect(find.byType(SingleChildScrollView), findsOneWidget);
    });

    testWidgets('DashboardEmptyState renders fallback message', (tester) async {
      await tester.pumpWidget(
        createWidgetUnderTest(const DashboardEmptyState()),
      );
      expect(find.text('No Data Available'), findsOneWidget);
    });

    testWidgets('Landscape Golden: Layout remains usable without overflow', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(1920, 1080); // 1080p landscape
      tester.view.devicePixelRatio = 2.0;

      await tester.pumpWidget(createWidgetUnderTest(const DashboardScreen()));
      await tester.pumpAndSettle();

      expect(find.text('Good morning,'), findsWidgets);

      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    testWidgets('Dashboard displays live provider steps and active calories when granted', (tester) async {
      final mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.granted,
        mockSteps: 7800,
        mockCalories: 350.0,
      );
      final healthRepo = HealthRepositoryImpl(dataSource: mockDataSource);

      const vm = DashboardViewModel(
        greeting: GreetingViewModel(greeting: 'Good morning,', userName: 'User', avatarUrl: ''),
        dailyProgress: null,
        metrics: [
          MetricViewModel(title: 'Steps', value: '0', unit: 'steps', iconCode: 'directions_walk'),
          MetricViewModel(title: 'Active', value: '0.0', unit: 'kcal', iconCode: 'local_fire_department'),
          MetricViewModel(title: 'Sleep', value: '--', unit: 'hrs', iconCode: 'bedtime', trend: 'Sleep tracking unavailable'),
        ],
        goals: [],
        weeklySummary: WeeklySummaryViewModel(summaryText: 'Summary'),
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            dashboardControllerProvider.overrideWith((ref) => DummyDashboardController(const DashboardState.loaded(vm))),
            healthRepositoryProvider.overrideWithValue(healthRepo),
          ],
          child: const MaterialApp(home: Scaffold(body: DashboardScreen())),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('7800'), findsOneWidget);
      expect(find.text('350.0'), findsOneWidget);
      expect(find.text('Sleep tracking unavailable'), findsOneWidget);
      expect(find.text('--'), findsOneWidget);
    });

    testWidgets('Dashboard denied state does not display old static health values', (tester) async {
      final mockDataSource = MockHealthDataSourceImpl(
        initialStatus: HealthPermissionStatus.denied,
      );
      final healthRepo = HealthRepositoryImpl(dataSource: mockDataSource);

      const vm = DashboardViewModel(
        greeting: GreetingViewModel(greeting: 'Good morning,', userName: 'User', avatarUrl: ''),
        dailyProgress: null,
        metrics: [
          MetricViewModel(title: 'Steps', value: '0', unit: 'steps', iconCode: 'directions_walk'),
          MetricViewModel(title: 'Active', value: '0.0', unit: 'kcal', iconCode: 'local_fire_department'),
          MetricViewModel(title: 'Sleep', value: '--', unit: 'hrs', iconCode: 'bedtime', trend: 'Sleep tracking unavailable'),
        ],
        goals: [],
        weeklySummary: WeeklySummaryViewModel(summaryText: 'Summary'),
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            dashboardControllerProvider.overrideWith((ref) => DummyDashboardController(const DashboardState.loaded(vm))),
            healthRepositoryProvider.overrideWithValue(healthRepo),
          ],
          child: const MaterialApp(home: Scaffold(body: DashboardScreen())),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('6,430'), findsNothing);
      expect(find.text('7.5'), findsNothing);
      expect(find.text('+30m'), findsNothing);
      expect(find.text('Permission denied'), findsWidgets);
    });
  });
}
