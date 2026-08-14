import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/entities/daily_nutrition_entity.dart';
import '../../domain/repositories/nutrition_repository.dart';

class FetchDailyNutritionUseCase {
  FetchDailyNutritionUseCase(this.repository);
  final NutritionRepository repository;

  Future<Either<AppException, DailyNutritionEntity>> execute(
    DateTime date, {
    bool forceRefresh = false,
  }) {
    return repository.fetchDailyNutrition(date, forceRefresh: forceRefresh);
  }
}
