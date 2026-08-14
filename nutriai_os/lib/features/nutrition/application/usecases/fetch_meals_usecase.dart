import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/entities/meal_entity.dart';
import '../../domain/repositories/nutrition_repository.dart';

class FetchMealsUseCase {
  FetchMealsUseCase(this.repository);
  final NutritionRepository repository;

  Future<Either<AppException, List<MealEntity>>> execute(DateTime date) {
    return repository.fetchMeals(date);
  }
}
