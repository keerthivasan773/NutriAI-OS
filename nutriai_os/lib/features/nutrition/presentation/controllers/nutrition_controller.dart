import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../application/usecases/fetch_daily_nutrition_usecase.dart';
import '../../application/usecases/log_meal_usecase.dart';
import '../../application/usecases/log_water_usecase.dart';
import '../mappers/nutrition_view_model_mapper.dart';
import 'nutrition_state.dart';

import '../../domain/entities/meal_entity.dart';
import '../../domain/entities/water_entity.dart';

class NutritionController extends StateNotifier<NutritionState> {
  NutritionController({
    required this.fetchDailyNutritionUseCase,
    required this.logMealUseCase,
    required this.logWaterUseCase,
  }) : super(const NutritionState.initial());
  final FetchDailyNutritionUseCase fetchDailyNutritionUseCase;
  final LogMealUseCase logMealUseCase;
  final LogWaterUseCase logWaterUseCase;

  Future<void> load(DateTime date) async {
    state = const NutritionState.loading();
    final result = await fetchDailyNutritionUseCase.execute(date);

    bool hasCache = false;
    state = result.fold(
      (exception) => NutritionState.error(exception),
      (entity) {
        hasCache = true;
        final viewModel = NutritionViewModelMapper.toViewModel(entity);
        return NutritionState.loaded(viewModel);
      },
    );

    if (hasCache) {
      // Trigger background refresh which uses forceRefresh
      await refresh(date);
    }
  }

  Future<void> refresh(DateTime date) async {
    state.maybeWhen(
      loaded: (data) => state = NutritionState.refreshing(data),
      orElse: () {},
    );

    final result = await fetchDailyNutritionUseCase.execute(
      date,
      forceRefresh: true,
    );
    state = result.fold(
      (exception) => NutritionState.error(exception),
      (entity) {
        final viewModel = NutritionViewModelMapper.toViewModel(entity);
        return NutritionState.loaded(viewModel);
      },
    );
  }

  Future<bool> logWater({
    double amount = 250.0,
    String unit = 'ml',
    DateTime? date,
  }) async {
    final targetDate = date ?? DateTime.now();
    final waterEntity = WaterEntity(
      amount: amount,
      unit: unit,
      timestamp: DateTime.now(),
    );

    final result = await logWaterUseCase.execute(waterEntity);
    return result.fold(
      (exception) => false,
      (_) {
        refresh(targetDate);
        return true;
      },
    );
  }

  Future<bool> logMeal(MealEntity meal) async {
    final result = await logMealUseCase.execute(meal);
    return result.fold(
      (exception) => false,
      (_) {
        refresh(meal.timestamp);
        return true;
      },
    );
  }
}
