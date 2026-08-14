import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';
import 'package:nutriai_os/features/nutrition/data/datasources/remote_nutrition_data_source.dart';
import 'package:nutriai_os/features/nutrition/data/datasources/local_nutrition_data_source.dart';
import 'package:nutriai_os/features/nutrition/data/repositories/nutrition_repository_impl.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/daily_nutrition_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/nutrition_summary_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/nutrition_goal_dto.dart';
import 'package:nutriai_os/features/nutrition/domain/entities/daily_nutrition_entity.dart';

class MockRemoteDataSource extends Mock implements RemoteNutritionDataSource {}

class MockLocalDataSource extends Mock implements LocalNutritionDataSource {}

class FakeDailyNutritionDTO extends Fake implements DailyNutritionDTO {}

void main() {
  setUpAll(() {
    registerFallbackValue(FakeDailyNutritionDTO());
  });

  late MockRemoteDataSource mockRemoteDataSource;
  late MockLocalDataSource mockLocalDataSource;
  late NutritionRepositoryImpl repository;

  setUp(() {
    mockRemoteDataSource = MockRemoteDataSource();
    mockLocalDataSource = MockLocalDataSource();
    repository = NutritionRepositoryImpl(
      remoteDataSource: mockRemoteDataSource,
      localDataSource: mockLocalDataSource,
    );
  });

  group('NutritionRepositoryImpl', () {
    final tDate = DateTime(2023, 1, 1);
    final tDto = DailyNutritionDTO(
      date: tDate,
      summary: const NutritionSummaryDTO(
        totalCalories: 1500,
        totalProtein: 100,
        totalCarbs: 150,
        totalFat: 50,
      ),
      goals: const NutritionGoalDTO(
        calories: 2000,
        protein: 150,
        carbohydrates: 200,
        fat: 65,
        fiber: 30,
        sugar: 50,
        sodium: 2300,
        water: 2500,
      ),
      meals: const [],
      waterLogs: const [],
    );

    test('fetchDailyNutrition returns Right(DailyNutritionEntity) on success',
        () async {
      when(() => mockLocalDataSource.fetchDailyNutrition(any()))
          .thenAnswer((_) async => null);
      when(() => mockRemoteDataSource.fetchDailyNutrition(any()))
          .thenAnswer((_) async => tDto);
      when(() => mockLocalDataSource.saveDailyNutrition(any()))
          .thenAnswer((_) async => {});

      final result = await repository.fetchDailyNutrition(tDate);

      expect(result.isRight, isTrue);
      result.fold(
        (l) => fail('Should not fail'),
        (r) {
          expect(r, isA<DailyNutritionEntity>());
          expect(r.summary.totalCalories, 1500);
        },
      );
    });

    test(
        'fetchDailyNutrition returns Left(AppException) if source throws AppException',
        () async {
      const tException = ServerException('401 Unauthorized');
      when(() => mockLocalDataSource.fetchDailyNutrition(any()))
          .thenAnswer((_) async => null);
      when(() => mockRemoteDataSource.fetchDailyNutrition(any()))
          .thenThrow(tException);

      final result = await repository.fetchDailyNutrition(tDate);

      expect(result.isLeft, isTrue);
      result.fold(
        (l) {
          expect(l, isA<ServerException>());
          expect(l.message, '401 Unauthorized');
        },
        (r) => fail('Should not succeed'),
      );
    });

    test(
        'fetchDailyNutrition returns Left(ServerException) if source throws generic Exception',
        () async {
      when(() => mockLocalDataSource.fetchDailyNutrition(any()))
          .thenAnswer((_) async => null);
      when(() => mockRemoteDataSource.fetchDailyNutrition(any()))
          .thenThrow(Exception('Generic error'));

      final result = await repository.fetchDailyNutrition(tDate);

      expect(result.isLeft, isTrue);
      result.fold(
        (l) {
          expect(l, isA<ServerException>());
          expect(l.message, 'Failed to fetch nutrition data');
        },
        (r) => fail('Should not succeed'),
      );
    });
  });
}
