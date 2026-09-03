import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/core/shared_kernel/domain/either.dart';
import 'package:nutriai_os/features/nutrition/application/usecases/fetch_daily_nutrition_usecase.dart';
import 'package:nutriai_os/features/nutrition/application/usecases/log_meal_usecase.dart';
import 'package:nutriai_os/features/nutrition/application/usecases/log_water_usecase.dart';
import 'package:nutriai_os/features/nutrition/presentation/controllers/nutrition_controller.dart';
import 'package:nutriai_os/features/nutrition/presentation/controllers/nutrition_state.dart';
import 'package:nutriai_os/features/nutrition/domain/entities/daily_nutrition_entity.dart';
import 'package:nutriai_os/features/nutrition/domain/entities/nutrition_summary_entity.dart';
import 'package:nutriai_os/features/nutrition/domain/entities/nutrition_goal_entity.dart';

class MockFetchUseCase extends Mock implements FetchDailyNutritionUseCase {}

class MockLogMealUseCase extends Mock implements LogMealUseCase {}

class MockLogWaterUseCase extends Mock implements LogWaterUseCase {}

void main() {
  setUpAll(() {
    registerFallbackValue(DateTime.now());
  });

  late MockFetchUseCase fetchUseCase;
  late NutritionController controller;

  setUp(() {
    fetchUseCase = MockFetchUseCase();
    controller = NutritionController(
      fetchDailyNutritionUseCase: fetchUseCase,
      logMealUseCase: MockLogMealUseCase(),
      logWaterUseCase: MockLogWaterUseCase(),
    );
  });

  final mockEntity = DailyNutritionEntity(
    date: DateTime.now(),
    summary: const NutritionSummaryEntity(
      totalCalories: 0,
      totalProtein: 0,
      totalCarbs: 0,
      totalFat: 0,
    ),
    goals: const NutritionGoalEntity(
      calories: 2000,
      protein: 150,
      carbohydrates: 250,
      fat: 70,
      fiber: 30,
      sugar: 25,
      sodium: 1500,
      water: 2.5,
    ),
    meals: const [],
    waterLogs: const [],
  );

  test(
    'load() transitions from Loading to Loaded when data is present',
    () async {
      when(
        () => fetchUseCase.execute(
          any(),
          forceRefresh: any(named: 'forceRefresh'),
        ),
      ).thenAnswer((_) async => Right(mockEntity));

      expect(controller.state, const NutritionState.initial());

      final loadFuture = controller.load(DateTime.now());
      expect(controller.state, const NutritionState.loading());

      await loadFuture;
      expect(
        controller.state.maybeWhen(loaded: (_) => true, orElse: () => false),
        isTrue,
      );
    },
  );

  test('refresh() transitions to refreshing state and loads updated data', () async {
    when(
      () => fetchUseCase.execute(any(), forceRefresh: any(named: 'forceRefresh')),
    ).thenAnswer((_) async => Right(mockEntity));

    await controller.load(DateTime.now());
    expect(
      controller.state.maybeWhen(loaded: (_) => true, orElse: () => false),
      isTrue,
    );

    final refreshFuture = controller.refresh(DateTime.now());
    expect(
      controller.state.maybeWhen(refreshing: (_) => true, orElse: () => false),
      isTrue,
    );

    await refreshFuture;
    expect(
      controller.state.maybeWhen(loaded: (_) => true, orElse: () => false),
      isTrue,
    );
  });
}
