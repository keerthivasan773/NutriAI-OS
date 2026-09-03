import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/core/network/api_client.dart';
import 'package:nutriai_os/features/nutrition/data/datasources/remote_nutrition_data_source.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/daily_nutrition_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/meal_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/water_dto.dart';

class MockApiClient extends Mock implements ApiClient {}

void main() {
  late MockApiClient mockApiClient;
  late RemoteNutritionDataSourceImpl dataSource;

  setUp(() {
    mockApiClient = MockApiClient();
    dataSource = RemoteNutritionDataSourceImpl(mockApiClient);
  });

  group('RemoteNutritionDataSource', () {
    final tDate = DateTime(2023, 1, 1);
    final tDateStr = tDate.toIso8601String();

    test('fetchDailyNutrition returns DailyNutritionDTO', () async {
      final tData = {
        'date': tDateStr,
        'summary': {
          'totalCalories': 1500.0,
          'totalProtein': 100.0,
          'totalCarbs': 150.0,
          'totalFat': 50.0,
        },
        'goals': {
          'calories': 2000.0,
          'protein': 150.0,
          'carbohydrates': 200.0,
          'fat': 65.0,
          'fiber': 30.0,
          'sugar': 50.0,
          'sodium': 2300.0,
          'water': 2500.0,
        },
        'meals': [],
        'waterLogs': [],
      };

      when(
        () => mockApiClient.get<Map<String, dynamic>>(
          any(),
          queryParameters: any(named: 'queryParameters'),
        ),
      ).thenAnswer(
        (_) async => Response(
          requestOptions: RequestOptions(path: ''),
          data: tData,
          statusCode: 200,
        ),
      );

      final result = await dataSource.fetchDailyNutrition(tDate);

      expect(result, isA<DailyNutritionDTO>());
      expect(result.summary.totalCalories, 1500.0);
      verify(
        () => mockApiClient.get<Map<String, dynamic>>(
          '/nutrition/daily',
          queryParameters: {'date': '2023-01-01'},
        ),
      ).called(1);
    });

    test('fetchMeals returns List<MealDTO>', () async {
      final tData = [
        {
          'id': 'm1',
          'mealType': 'Breakfast',
          'foods': [],
          'timestamp': tDateStr,
        }
      ];

      when(
        () => mockApiClient.get<List<dynamic>>(
          any(),
          queryParameters: any(named: 'queryParameters'),
        ),
      ).thenAnswer(
        (_) async => Response(
          requestOptions: RequestOptions(path: ''),
          data: tData,
          statusCode: 200,
        ),
      );

      final result = await dataSource.fetchMeals(tDate);

      expect(result, isA<List<MealDTO>>());
      expect(result.length, 1);
      expect(result.first.id, 'm1');
    });

    test('logWater calls post endpoint', () async {
      final water = WaterDTO(amount: 500, unit: 'ml', timestamp: tDate);

      when(
        () => mockApiClient.post<dynamic>(
          any(),
          data: any(named: 'data'),
        ),
      ).thenAnswer(
        (_) async => Response(
          requestOptions: RequestOptions(path: ''),
          statusCode: 200,
        ),
      );

      await dataSource.logWater(water);

      verify(
        () => mockApiClient.post<dynamic>(
          '/nutrition/water',
          data: water.toJson(),
        ),
      ).called(1);
    });

    test('date query parameters format as YYYY-MM-DD without UTC conversion', () async {
      final lateNightDate = DateTime(2026, 9, 3, 23, 45, 0); // 11:45 PM local

      when(
        () => mockApiClient.get<Map<String, dynamic>>(
          any(),
          queryParameters: any(named: 'queryParameters'),
        ),
      ).thenAnswer(
        (_) async => Response(
          requestOptions: RequestOptions(path: ''),
          data: {
            'date': '2026-09-03',
            'summary': {'totalCalories': 0.0, 'totalProtein': 0.0, 'totalCarbs': 0.0, 'totalFat': 0.0},
            'goals': {'calories': 2000.0, 'protein': 150.0, 'carbohydrates': 200.0, 'fat': 65.0, 'fiber': 30.0, 'sugar': 50.0, 'sodium': 2300.0, 'water': 2500.0},
            'meals': [],
            'waterLogs': [],
          },
          statusCode: 200,
        ),
      );

      await dataSource.fetchDailyNutrition(lateNightDate);

      verify(
        () => mockApiClient.get<Map<String, dynamic>>(
          '/nutrition/daily',
          queryParameters: {'date': '2026-09-03'},
        ),
      ).called(1);
    });
  });
}
