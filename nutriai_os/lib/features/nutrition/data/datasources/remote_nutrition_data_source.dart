import '../../../../core/network/api_client.dart';
import '../dtos/daily_nutrition_dto.dart';
import '../dtos/meal_dto.dart';
import '../dtos/water_dto.dart';
import '../mock/mock_nutrition_service.dart';

abstract class RemoteNutritionDataSource {
  Future<DailyNutritionDTO> fetchDailyNutrition(DateTime date);
  Future<List<MealDTO>> fetchMeals(DateTime date);
  Future<List<WaterDTO>> fetchWater(DateTime date);
  Future<void> logMeal(MealDTO meal);
  Future<void> logWater(WaterDTO water);
}

class RemoteNutritionDataSourceImpl implements RemoteNutritionDataSource {
  RemoteNutritionDataSourceImpl(this._apiClient);

  final ApiClient _apiClient;

  static const String _dailyEndpoint = '/nutrition/daily';
  static const String _mealsEndpoint = '/nutrition/meals';
  static const String _waterEndpoint = '/nutrition/water';

  String _formatDate(DateTime date) {
    final y = date.year.toString().padLeft(4, '0');
    final m = date.month.toString().padLeft(2, '0');
    final d = date.day.toString().padLeft(2, '0');
    return '$y-$m-$d';
  }

  @override
  Future<DailyNutritionDTO> fetchDailyNutrition(DateTime date) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      _dailyEndpoint,
      queryParameters: {'date': _formatDate(date)},
    );
    return DailyNutritionDTO.fromJson(response.data!);
  }

  @override
  Future<List<MealDTO>> fetchMeals(DateTime date) async {
    final response = await _apiClient.get<List<dynamic>>(
      _mealsEndpoint,
      queryParameters: {'date': _formatDate(date)},
    );
    return response.data!
        .map((e) => MealDTO.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  @override
  Future<List<WaterDTO>> fetchWater(DateTime date) async {
    final response = await _apiClient.get<List<dynamic>>(
      _waterEndpoint,
      queryParameters: {'date': _formatDate(date)},
    );
    return response.data!
        .map((e) => WaterDTO.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  @override
  Future<void> logMeal(MealDTO meal) async {
    await _apiClient.post<dynamic>(
      _mealsEndpoint,
      data: meal.toJson(),
    );
  }

  @override
  Future<void> logWater(WaterDTO water) async {
    await _apiClient.post<dynamic>(
      _waterEndpoint,
      data: water.toJson(),
    );
  }
}

class MockRemoteNutritionDataSourceImpl implements RemoteNutritionDataSource {
  MockRemoteNutritionDataSourceImpl(this.service);

  final MockNutritionService service;

  @override
  Future<DailyNutritionDTO> fetchDailyNutrition(DateTime date) =>
      service.fetchDailyNutrition(date);

  @override
  Future<List<MealDTO>> fetchMeals(DateTime date) => service.fetchMeals(date);

  @override
  Future<List<WaterDTO>> fetchWater(DateTime date) => service.fetchWater(date);

  @override
  Future<void> logMeal(MealDTO meal) => service.logMeal(meal);

  @override
  Future<void> logWater(WaterDTO water) => service.logWater(water);
}
