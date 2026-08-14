import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';
import 'package:nutriai_os/features/nutrition/data/repositories/nutrition_repository_impl.dart';
import 'package:nutriai_os/features/nutrition/data/datasources/remote_nutrition_data_source.dart';
import 'package:nutriai_os/features/nutrition/data/datasources/local_nutrition_data_source.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/daily_nutrition_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/nutrition_summary_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/nutrition_goal_dto.dart';

class MockRemoteDataSource extends Mock implements RemoteNutritionDataSource {}

class MockLocalDataSource extends Mock implements LocalNutritionDataSource {}

class FakeDailyNutritionDTO extends Fake implements DailyNutritionDTO {}

void main() {
  setUpAll(() {
    registerFallbackValue(FakeDailyNutritionDTO());
  });

  group('Offline Validation Scenarios', () {
    late MockRemoteDataSource remote;
    late MockLocalDataSource local;
    late NutritionRepositoryImpl repository;
    late DateTime testDate;
    late DailyNutritionDTO mockDto;

    setUp(() {
      remote = MockRemoteDataSource();
      local = MockLocalDataSource();
      repository = NutritionRepositoryImpl(
        remoteDataSource: remote,
        localDataSource: local,
      );
      testDate = DateTime(2023, 1, 1);
      mockDto = DailyNutritionDTO(
        date: testDate,
        summary: const NutritionSummaryDTO(
          totalCalories: 100,
          totalProtein: 10,
          totalCarbs: 10,
          totalFat: 10,
        ),
        goals: const NutritionGoalDTO(
          calories: 2000,
          protein: 150,
          carbohydrates: 250,
          fat: 70,
          fiber: 30,
          sugar: 25,
          sodium: 1500,
          water: 2.5,
        ),
        meals: const [],
        waterLogs: const [],
      );
    });

    test('Scenario A: Cached + Online -> Show cache immediately', () async {
      when(() => local.fetchDailyNutrition(testDate))
          .thenAnswer((_) async => mockDto);
      final result =
          await repository.fetchDailyNutrition(testDate, forceRefresh: false);

      result.fold(
        (l) => fail('Should succeed'),
        (r) => expect(r, isNotNull),
      );

      verify(() => local.fetchDailyNutrition(testDate)).called(1);
      verifyNever(() => remote.fetchDailyNutrition(testDate));
    });

    test('Scenario B: Cached + Offline -> Preserve cache', () async {
      when(() => local.fetchDailyNutrition(testDate))
          .thenAnswer((_) async => mockDto);
      when(() => remote.fetchDailyNutrition(testDate))
          .thenThrow(Exception('Offline'));
      final result =
          await repository.fetchDailyNutrition(testDate, forceRefresh: true);

      result.fold(
        (l) => fail('Should succeed'),
        (r) => expect(r, isNotNull),
      );
      verify(() => local.fetchDailyNutrition(testDate)).called(1);
      verify(() => remote.fetchDailyNutrition(testDate)).called(1);
    });

    test('Scenario C: No Cache + Online -> Fetch remote, save cache, show data',
        () async {
      when(() => local.fetchDailyNutrition(testDate))
          .thenAnswer((_) async => null);
      when(() => local.saveDailyNutrition(any())).thenAnswer((_) async {});
      when(() => remote.fetchDailyNutrition(testDate))
          .thenAnswer((_) async => mockDto);

      final result =
          await repository.fetchDailyNutrition(testDate, forceRefresh: false);

      result.fold(
        (l) => fail('Should succeed'),
        (r) => expect(r, isNotNull),
      );
      verify(() => remote.fetchDailyNutrition(testDate)).called(1);
      verify(() => local.saveDailyNutrition(any())).called(1);
    });

    test('Scenario D: No Cache + Offline -> Error gracefully', () async {
      when(() => local.fetchDailyNutrition(testDate))
          .thenAnswer((_) async => null);
      when(() => remote.fetchDailyNutrition(testDate))
          .thenThrow(Exception('Offline'));

      final result =
          await repository.fetchDailyNutrition(testDate, forceRefresh: false);

      result.fold(
        (l) => expect(l, isA<ServerException>()),
        (r) => fail('Should not succeed'),
      );
    });
  });
}
