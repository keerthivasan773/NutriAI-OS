import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../application/usecases/fetch_daily_nutrition_usecase.dart';
import '../../application/usecases/log_meal_usecase.dart';
import '../../application/usecases/log_water_usecase.dart';
import '../mappers/nutrition_view_model_mapper.dart';
import 'nutrition_state.dart';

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
    state = result.fold((exception) => NutritionState.error(exception), (
      entity,
    ) {
      hasCache = true;
      if (entity.meals.isEmpty && entity.waterLogs.isEmpty) {
        return const NutritionState.empty();
      }
      final viewModel = NutritionViewModelMapper.toViewModel(entity);
      return NutritionState.loaded(viewModel);
    });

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
    state = result.fold((exception) => NutritionState.error(exception), (
      entity,
    ) {
      if (entity.meals.isEmpty && entity.waterLogs.isEmpty) {
        return const NutritionState.empty();
      }
      final viewModel = NutritionViewModelMapper.toViewModel(entity);
      return NutritionState.loaded(viewModel);
    });
  }
}
