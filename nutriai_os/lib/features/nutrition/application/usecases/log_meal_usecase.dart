import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/entities/meal_entity.dart';
import '../../domain/repositories/nutrition_repository.dart';

class LogMealUseCase {
  LogMealUseCase(this.repository);
  final NutritionRepository repository;

  Future<Either<AppException, void>> execute(MealEntity meal) {
    return repository.logMeal(meal);
  }
}
