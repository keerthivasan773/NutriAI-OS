import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../entities/daily_nutrition_entity.dart';
import '../entities/meal_entity.dart';
import '../entities/water_entity.dart';

abstract class NutritionRepository {
  Future<Either<AppException, DailyNutritionEntity>> fetchDailyNutrition(
    DateTime date, {
    bool forceRefresh = false,
  });
  Future<Either<AppException, List<MealEntity>>> fetchMeals(DateTime date);
  Future<Either<AppException, List<WaterEntity>>> fetchWater(DateTime date);
  Future<Either<AppException, void>> logMeal(MealEntity meal);
  Future<Either<AppException, void>> logWater(WaterEntity water);
}
