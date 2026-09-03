import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/nutrition/presentation/screens/nutrition_screen.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nutriai_os/features/nutrition/presentation/providers/nutrition_providers.dart';
import 'package:nutriai_os/features/nutrition/presentation/controllers/nutrition_state.dart';
import 'package:nutriai_os/features/nutrition/presentation/models/nutrition_dummy_data.dart';
import 'package:nutriai_os/features/nutrition/presentation/controllers/nutrition_controller.dart';
import 'package:nutriai_os/features/nutrition/application/usecases/fetch_daily_nutrition_usecase.dart';
import 'package:nutriai_os/features/nutrition/application/usecases/log_meal_usecase.dart';
import 'package:nutriai_os/features/nutrition/application/usecases/log_water_usecase.dart';
import 'package:mocktail/mocktail.dart';

class MockFetchDailyNutritionUseCase extends Mock
    implements FetchDailyNutritionUseCase {}

class MockLogMealUseCase extends Mock implements LogMealUseCase {}

class MockLogWaterUseCase extends Mock implements LogWaterUseCase {}

class DummyNutritionController extends NutritionController {
  DummyNutritionController(NutritionState initialState)
      : super(
          fetchDailyNutritionUseCase: MockFetchDailyNutritionUseCase(),
          logMealUseCase: MockLogMealUseCase(),
          logWaterUseCase: MockLogWaterUseCase(),
        ) {
    state = initialState;
  }
}

void main() {
  Widget createWidgetUnderTest() {
    const vm = NutritionDummyData.dailyNutrition;

    return ProviderScope(
      overrides: [
        nutritionControllerProvider.overrideWith((ref) {
          return DummyNutritionController(const NutritionState.loaded(vm));
        }),
      ],
      child: MaterialApp(
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: Colors.green),
          useMaterial3: true,
        ),
        home: const NutritionScreen(),
      ),
    );
  }

  testWidgets('NutritionScreen renders hero and macro grid on phone layout', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1080, 2400); // Phone portrait
    tester.view.devicePixelRatio = 3.0;

    await tester.pumpWidget(createWidgetUnderTest());
    await tester.pump(const Duration(seconds: 1));
    await tester.pump();

    expect(
      find.text('Daily Summary'),
      findsNothing,
    ); // Semantics handles reading
    expect(find.text('Protein'), findsOneWidget);
    expect(find.text('Carbs'), findsOneWidget);
    expect(find.text('Fat'), findsOneWidget);
    expect(find.text('Fiber'), findsOneWidget);

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
  });

  testWidgets('NutritionScreen handles landscape tablet layout', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1920, 1080); // Landscape
    tester.view.devicePixelRatio = 2.0;

    await tester.pumpWidget(createWidgetUnderTest());
    await tester.pump(const Duration(seconds: 1));
    await tester.pump();

    // Both MealTimeline and QuickActions should exist on screen in dual column
    expect(find.text('Meal Timeline'), findsOneWidget);
    expect(find.text('Log Meal'), findsOneWidget);

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
  });

  testWidgets('NutritionScreen responsive layout on 360dp phone width', (tester) async {
    tester.view.physicalSize = const Size(360, 800); // 360dp phone
    tester.view.devicePixelRatio = 1.0;

    await tester.pumpWidget(createWidgetUnderTest());
    await tester.pumpAndSettle();

    expect(find.text('Protein'), findsOneWidget);
    expect(find.text('Carbs'), findsOneWidget);
    expect(find.text('Fat'), findsOneWidget);

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
  });

  testWidgets('NutritionScreen responsive layout on 600dp tablet width', (tester) async {
    tester.view.physicalSize = const Size(600, 1024); // 600dp tablet
    tester.view.devicePixelRatio = 1.0;

    await tester.pumpWidget(createWidgetUnderTest());
    await tester.pumpAndSettle();

    expect(find.text('Protein'), findsOneWidget);
    expect(find.text('Meal Timeline'), findsOneWidget);

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
  });
}
