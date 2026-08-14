import '../../../../core/shared_kernel/domain/either.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/entities/daily_nutrition_entity.dart';
import '../../domain/entities/meal_entity.dart';
import '../../domain/entities/water_entity.dart';
import '../../domain/repositories/nutrition_repository.dart';
import '../datasources/remote_nutrition_data_source.dart';
import '../datasources/local_nutrition_data_source.dart';
import '../mappers/nutrition_mapper.dart';
import '../dtos/meal_dto.dart';
import '../dtos/water_dto.dart';

class NutritionRepositoryImpl implements NutritionRepository {
  NutritionRepositoryImpl({
    required this.remoteDataSource,
    required this.localDataSource,
  });

  final RemoteNutritionDataSource remoteDataSource;
  final LocalNutritionDataSource localDataSource;

  @override
  Future<Either<AppException, DailyNutritionEntity>> fetchDailyNutrition(
    DateTime date, {
    bool forceRefresh = false,
  }) async {
    try {
      if (!forceRefresh) {
        final cachedDto = await localDataSource.fetchDailyNutrition(date);
        if (cachedDto != null) {
          return Right(NutritionMapper.toEntity(cachedDto));
        }
      }

      final dto = await remoteDataSource.fetchDailyNutrition(date);
      await localDataSource.saveDailyNutrition(dto);
      return Right(NutritionMapper.toEntity(dto));
    } on AppException catch (e) {
      final cachedDto = await localDataSource.fetchDailyNutrition(date);
      if (cachedDto != null) {
        return Right(NutritionMapper.toEntity(cachedDto));
      }
      return Left(e);
    } catch (e) {
      final cachedDto = await localDataSource.fetchDailyNutrition(date);
      if (cachedDto != null) {
        return Right(NutritionMapper.toEntity(cachedDto));
      }
      return const Left(
        ServerException(
          'Failed to fetch nutrition data',
          code: 'FETCH_ERROR',
        ),
      );
    }
  }

  @override
  Future<Either<AppException, List<MealEntity>>> fetchMeals(
    DateTime date,
  ) async {
    try {
      final dtos = await remoteDataSource.fetchMeals(date);
      return Right(
        dtos.map((dto) => NutritionMapper.toMealEntity(dto)).toList(),
      );
    } on AppException catch (e) {
      final cached = await localDataSource.fetchMeals(date);
      if (cached.isNotEmpty) {
        return Right(
          cached.map((dto) => NutritionMapper.toMealEntity(dto)).toList(),
        );
      }
      return Left(e);
    } catch (e) {
      final cached = await localDataSource.fetchMeals(date);
      if (cached.isNotEmpty) {
        return Right(
          cached.map((dto) => NutritionMapper.toMealEntity(dto)).toList(),
        );
      }
      return const Left(
        ServerException('Failed to fetch meals', code: 'FETCH_ERROR'),
      );
    }
  }

  @override
  Future<Either<AppException, List<WaterEntity>>> fetchWater(
    DateTime date,
  ) async {
    try {
      final dtos = await remoteDataSource.fetchWater(date);
      return Right(
        dtos.map((dto) => NutritionMapper.toWaterEntity(dto)).toList(),
      );
    } on AppException catch (e) {
      final cached = await localDataSource.fetchWater(date);
      if (cached.isNotEmpty) {
        return Right(
          cached.map((dto) => NutritionMapper.toWaterEntity(dto)).toList(),
        );
      }
      return Left(e);
    } catch (e) {
      final cached = await localDataSource.fetchWater(date);
      if (cached.isNotEmpty) {
        return Right(
          cached.map((dto) => NutritionMapper.toWaterEntity(dto)).toList(),
        );
      }
      return const Left(
        ServerException('Failed to fetch water', code: 'FETCH_ERROR'),
      );
    }
  }

  @override
  Future<Either<AppException, void>> logMeal(MealEntity meal) async {
    try {
      final dto = MealDTO(
        id: meal.id,
        mealType: meal.mealType,
        foods: [],
        timestamp: meal.timestamp,
      );
      await remoteDataSource.logMeal(dto);
      return const Right(null);
    } on AppException catch (e) {
      return Left(e);
    } catch (e) {
      return const Left(
        ServerException('Failed to log meal', code: 'LOG_ERROR'),
      );
    }
  }

  @override
  Future<Either<AppException, void>> logWater(WaterEntity water) async {
    try {
      final dto = WaterDTO(
        amount: water.amount,
        unit: water.unit,
        timestamp: water.timestamp,
      );
      await remoteDataSource.logWater(dto);
      return const Right(null);
    } on AppException catch (e) {
      return Left(e);
    } catch (e) {
      return const Left(
        ServerException('Failed to log water', code: 'LOG_ERROR'),
      );
    }
  }
}
