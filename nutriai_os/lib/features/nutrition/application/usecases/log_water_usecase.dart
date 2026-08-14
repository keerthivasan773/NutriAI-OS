import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/entities/water_entity.dart';
import '../../domain/repositories/nutrition_repository.dart';

class LogWaterUseCase {
  LogWaterUseCase(this.repository);
  final NutritionRepository repository;

  Future<Either<AppException, void>> execute(WaterEntity water) {
    return repository.logWater(water);
  }
}
