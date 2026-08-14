import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/entities/water_entity.dart';
import '../../domain/repositories/nutrition_repository.dart';

class FetchWaterUseCase {
  FetchWaterUseCase(this.repository);
  final NutritionRepository repository;

  Future<Either<AppException, List<WaterEntity>>> execute(DateTime date) {
    return repository.fetchWater(date);
  }
}
