import '../dtos/daily_nutrition_dto.dart';
import '../dtos/nutrition_summary_dto.dart';
import '../dtos/nutrition_goal_dto.dart';
import '../dtos/meal_dto.dart';
import '../dtos/water_dto.dart';
import '../dtos/food_dto.dart';

class MockNutritionService {
  MockNutritionService({
    this.latencyMs = 1500,
    this.shouldFail = false,
    this.isEmpty = false,
  });
  final int latencyMs;
  final bool shouldFail;
  final bool isEmpty;

  Future<void> _simulateLatency() async {
    await Future.delayed(Duration(milliseconds: latencyMs));
    if (shouldFail) {
      throw Exception('Mock network failure');
    }
  }

  Future<DailyNutritionDTO> fetchDailyNutrition(DateTime date) async {
    await _simulateLatency();

    if (isEmpty) {
      return DailyNutritionDTO(
        date: date,
        summary: const NutritionSummaryDTO(
          totalCalories: 0,
          totalProtein: 0,
          totalCarbs: 0,
          totalFat: 0,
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
        meals: [],
        waterLogs: [],
      );
    }

    return DailyNutritionDTO(
      date: date,
      summary: const NutritionSummaryDTO(
        totalCalories: 1850,
        totalProtein: 120,
        totalCarbs: 200,
        totalFat: 60,
      ),
      goals: const NutritionGoalDTO(
        calories: 2500,
        protein: 150,
        carbohydrates: 300,
        fat: 80,
        fiber: 30,
        sugar: 40,
        sodium: 2000,
        water: 2.5,
      ),
      meals: [
        MealDTO(
          id: '1',
          mealType: 'Breakfast',
          foods: const [
            FoodDTO(
              id: 'f1',
              name: 'Oatmeal',
              calories: 150,
              protein: 5,
              carbohydrates: 27,
              fat: 3,
              servingSize: 1,
              servingUnit: 'cup',
            ),
          ],
          timestamp: date.subtract(const Duration(hours: 4)),
        ),
      ],
      waterLogs: [
        WaterDTO(
          amount: 1.5,
          unit: 'L',
          timestamp: date.subtract(const Duration(hours: 2)),
        ),
      ],
    );
  }

  Future<List<MealDTO>> fetchMeals(DateTime date) async {
    await _simulateLatency();
    if (isEmpty) return [];
    return [
      MealDTO(
        id: '1',
        mealType: 'Breakfast',
        foods: const [
          FoodDTO(
            id: 'f1',
            name: 'Oatmeal',
            calories: 150,
            protein: 5,
            carbohydrates: 27,
            fat: 3,
            servingSize: 1,
            servingUnit: 'cup',
          ),
        ],
        timestamp: date,
      ),
    ];
  }

  Future<List<WaterDTO>> fetchWater(DateTime date) async {
    await _simulateLatency();
    if (isEmpty) return [];
    return [WaterDTO(amount: 1.5, unit: 'L', timestamp: date)];
  }

  Future<void> logMeal(MealDTO meal) async {
    await _simulateLatency();
  }

  Future<void> logWater(WaterDTO water) async {
    await _simulateLatency();
  }
}
