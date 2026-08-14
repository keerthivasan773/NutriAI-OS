import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/network_providers.dart';
import '../../../../core/network/network_config.dart';
import '../../../../core/local_storage/database_provider.dart';
import '../../data/datasources/local_nutrition_data_source.dart';
import '../../data/datasources/local_nutrition_data_source_impl.dart';
import '../../data/mock/mock_nutrition_service.dart';
import '../../data/datasources/remote_nutrition_data_source.dart';
import '../../data/repositories/nutrition_repository_impl.dart';
import '../../domain/repositories/nutrition_repository.dart';
import '../../application/usecases/fetch_daily_nutrition_usecase.dart';
import '../../application/usecases/log_meal_usecase.dart';
import '../../application/usecases/log_water_usecase.dart';
import '../controllers/nutrition_controller.dart';
import '../controllers/nutrition_state.dart';

final mockNutritionServiceProvider = Provider((ref) => MockNutritionService());

final remoteNutritionDataSourceProvider = Provider<RemoteNutritionDataSource>((
  ref,
) {
  if (NetworkConfig.isMock) {
    return MockRemoteNutritionDataSourceImpl(
      ref.watch(mockNutritionServiceProvider),
    );
  }
  return RemoteNutritionDataSourceImpl(ref.watch(apiClientProvider));
});

final localNutritionDataSourceProvider =
    Provider<LocalNutritionDataSource>((ref) {
  return LocalNutritionDataSourceImpl(ref.watch(appDatabaseProvider));
});

final nutritionRepositoryProvider = Provider<NutritionRepository>((ref) {
  return NutritionRepositoryImpl(
    remoteDataSource: ref.watch(remoteNutritionDataSourceProvider),
    localDataSource: ref.watch(localNutritionDataSourceProvider),
  );
});

final fetchDailyNutritionUseCaseProvider = Provider((ref) {
  return FetchDailyNutritionUseCase(ref.watch(nutritionRepositoryProvider));
});

final logMealUseCaseProvider = Provider((ref) {
  return LogMealUseCase(ref.watch(nutritionRepositoryProvider));
});

final logWaterUseCaseProvider = Provider((ref) {
  return LogWaterUseCase(ref.watch(nutritionRepositoryProvider));
});

final nutritionControllerProvider =
    StateNotifierProvider<NutritionController, NutritionState>((ref) {
  return NutritionController(
    fetchDailyNutritionUseCase: ref.watch(
      fetchDailyNutritionUseCaseProvider,
    ),
    logMealUseCase: ref.watch(logMealUseCaseProvider),
    logWaterUseCase: ref.watch(logWaterUseCaseProvider),
  )..load(DateTime.now());
});
