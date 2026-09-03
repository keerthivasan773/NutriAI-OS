import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nutriai_os/features/nutrition/presentation/screens/nutrition_screen.dart';
import 'package:nutriai_os/features/nutrition/presentation/providers/nutrition_providers.dart';
import 'package:nutriai_os/features/nutrition/presentation/controllers/nutrition_state.dart';
import 'package:nutriai_os/features/nutrition/presentation/controllers/nutrition_controller.dart';
import 'package:nutriai_os/features/nutrition/presentation/models/nutrition_dummy_data.dart';
import 'package:nutriai_os/features/nutrition/application/usecases/fetch_daily_nutrition_usecase.dart';
import 'package:nutriai_os/features/nutrition/application/usecases/log_meal_usecase.dart';
import 'package:nutriai_os/features/nutrition/application/usecases/log_water_usecase.dart';

class MockNutritionController extends StateNotifier<NutritionState>
    implements NutritionController {
  MockNutritionController(super.state);

  @override
  Future<void> load(DateTime date) async {}
  @override
  Future<void> refresh(DateTime date) async {}

  @override
  Future<bool> logWater({
    double amount = 250.0,
    String unit = 'ml',
    DateTime? date,
  }) async =>
      true;

  @override
  Future<bool> logMeal(dynamic meal) async => true;

  @override
  FetchDailyNutritionUseCase get fetchDailyNutritionUseCase =>
      throw UnimplementedError();
  @override
  LogMealUseCase get logMealUseCase => throw UnimplementedError();
  @override
  LogWaterUseCase get logWaterUseCase => throw UnimplementedError();
}

void main() {
  Widget createWidgetUnderTest(NutritionState state) {
    return ProviderScope(
      overrides: [
        nutritionControllerProvider.overrideWith(
          (ref) => MockNutritionController(state),
        ),
      ],
      child: const MaterialApp(home: NutritionScreen()),
    );
  }

  testWidgets('Renders NutritionEmptyState on empty state', (tester) async {
    await tester.pumpWidget(
      createWidgetUnderTest(const NutritionState.empty()),
    );
    expect(find.text('No meals logged yet.'), findsOneWidget);
  });

  testWidgets('Renders RefreshIndicator during refreshing state', (
    tester,
  ) async {
    await tester.pumpWidget(
      createWidgetUnderTest(
        const NutritionState.refreshing(NutritionDummyData.dailyNutrition),
      ),
    );
    expect(find.byType(RefreshIndicator), findsOneWidget);
    expect(find.text('Meal Timeline'), findsOneWidget); // Data is still visible
  });
}
