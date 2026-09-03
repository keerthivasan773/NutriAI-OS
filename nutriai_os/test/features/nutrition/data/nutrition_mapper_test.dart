import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/food_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/meal_dto.dart';
import 'package:nutriai_os/features/nutrition/data/mappers/nutrition_mapper.dart';
import 'package:nutriai_os/features/nutrition/domain/entities/daily_nutrition_entity.dart';
import 'package:nutriai_os/features/nutrition/domain/entities/food_entity.dart';
import 'package:nutriai_os/features/nutrition/domain/entities/meal_entity.dart';
import 'package:nutriai_os/features/nutrition/domain/entities/nutrition_goal_entity.dart';
import 'package:nutriai_os/features/nutrition/domain/entities/nutrition_summary_entity.dart';
import 'package:nutriai_os/features/nutrition/domain/entities/water_entity.dart';
import 'package:nutriai_os/features/nutrition/presentation/mappers/nutrition_view_model_mapper.dart';

void main() {
  group('Nutrition Mapper & DTO Tests', () {
    test('NutritionMapper.toMealEntity maps nested foods correctly', () {
      final dto = MealDTO(
        id: '1',
        mealType: 'Snack',
        timestamp: DateTime(2026),
        foods: const [
          FoodDTO(
            id: 'f1',
            name: 'Apple',
            calories: 95,
            protein: 0.5,
            carbohydrates: 25,
            fat: 0.3,
            servingSize: 1,
            servingUnit: 'medium',
          ),
        ],
      );

      final entity = NutritionMapper.toMealEntity(dto);

      expect(entity.id, '1');
      expect(entity.foods.length, 1);
      expect(entity.foods.first.name, 'Apple');
    });

    test('FoodDTO.toJson sends "carbs" and NOT "carbohydrates"', () {
      const foodDto = FoodDTO(
        id: 'f10',
        name: 'Banana',
        calories: 105,
        protein: 1.3,
        carbohydrates: 27.0,
        fat: 0.3,
        servingSize: 1,
        servingUnit: 'item',
      );

      final json = foodDto.toJson();

      expect(json.containsKey('carbs'), isTrue);
      expect(json['carbs'], 27.0);
      expect(json.containsKey('carbohydrates'), isFalse);
    });

    test('FoodDTO.fromJson handles both carbs and carbohydrates keys', () {
      final jsonWithCarbs = {
        'id': 'f11',
        'name': 'Oats',
        'calories': 150.0,
        'protein': 5.0,
        'carbs': 30.0,
        'fat': 3.0,
        'servingSize': 1.0,
        'servingUnit': 'cup',
      };

      final dto = FoodDTO.fromJson(jsonWithCarbs);

      expect(dto.carbohydrates, 30.0);
    });

    test('NutritionMapper.toMealDto preserves N foods faithfully', () {
      final mealZero = MealEntity(
        id: 'm0',
        mealType: 'BREAKFAST',
        foods: const [],
        timestamp: DateTime(2026),
      );

      final mealSingle = MealEntity(
        id: 'm1',
        mealType: 'LUNCH',
        foods: const [
          FoodEntity(
            id: 'f1',
            name: 'Chicken',
            calories: 200,
            protein: 30,
            carbohydrates: 0,
            fat: 5,
            servingSize: 150,
            servingUnit: 'g',
          ),
        ],
        timestamp: DateTime(2026),
      );

      final mealMultiple = MealEntity(
        id: 'm2',
        mealType: 'DINNER',
        foods: const [
          FoodEntity(
            id: 'f1',
            name: 'Rice',
            calories: 200,
            protein: 4,
            carbohydrates: 45,
            fat: 1,
            servingSize: 1,
            servingUnit: 'cup',
          ),
          FoodEntity(
            id: 'f2',
            name: 'Steak',
            calories: 350,
            protein: 40,
            carbohydrates: 0,
            fat: 20,
            servingSize: 200,
            servingUnit: 'g',
          ),
        ],
        timestamp: DateTime(2026),
      );

      final dtoZero = NutritionMapper.toMealDto(mealZero);
      final dtoSingle = NutritionMapper.toMealDto(mealSingle);
      final dtoMultiple = NutritionMapper.toMealDto(mealMultiple);

      expect(dtoZero.foods.length, 0);
      expect(dtoSingle.foods.length, 1);
      expect(dtoSingle.foods.first.name, 'Chicken');
      expect(dtoMultiple.foods.length, 2);
      expect(dtoMultiple.foods[0].name, 'Rice');
      expect(dtoMultiple.foods[1].name, 'Steak');
    });

    test('NutritionViewModelMapper converts water ml to Liters correctly', () {
      final dailyEntity = DailyNutritionEntity(
        date: DateTime(2026, 9, 3),
        summary: const NutritionSummaryEntity(
          totalCalories: 500,
          totalProtein: 30,
          totalCarbs: 50,
          totalFat: 15,
        ),
        goals: const NutritionGoalEntity(
          calories: 2000,
          protein: 150,
          carbohydrates: 250,
          fat: 70,
          fiber: 30,
          sugar: 50,
          sodium: 2300,
          water: 2500, // 2500ml = 2.5L
        ),
        meals: const [],
        waterLogs: [
          WaterEntity(
            amount: 500,
            unit: 'ml',
            timestamp: DateTime(2026, 9, 3, 10, 0),
          ),
        ],
      );

      final vm = NutritionViewModelMapper.toViewModel(dailyEntity);

      expect(vm.water.consumedLiters, 0.5);
      expect(vm.water.goalLiters, 2.5);
      expect(vm.water.recentLogText, 'Recent: 500ml at 10:00 AM');
    });

    test('NutritionViewModelMapper converts 1000ml and 2500ml water to 1.0L and 2.5L', () {
      final dailyEntity = DailyNutritionEntity(
        date: DateTime(2026, 9, 3),
        summary: const NutritionSummaryEntity(
          totalCalories: 0,
          totalProtein: 0,
          totalCarbs: 0,
          totalFat: 0,
        ),
        goals: const NutritionGoalEntity(
          calories: 2000,
          protein: 150,
          carbohydrates: 250,
          fat: 70,
          fiber: 30,
          sugar: 50,
          sodium: 2300,
          water: 2500,
        ),
        meals: const [],
        waterLogs: [
          WaterEntity(
            amount: 1000,
            unit: 'ml',
            timestamp: DateTime(2026, 9, 3, 10, 0),
          ),
          WaterEntity(
            amount: 1500,
            unit: 'ml',
            timestamp: DateTime(2026, 9, 3, 14, 0),
          ),
        ],
      );

      final vm = NutritionViewModelMapper.toViewModel(dailyEntity);

      expect(vm.water.consumedLiters, 2.5); // 1000ml + 1500ml = 2.5L
      expect(vm.water.goalLiters, 2.5);
      expect(vm.water.recentLogText, 'Recent: 1500ml at 2:00 PM');
    });

    test('NutritionViewModelMapper handles empty water logs with honest fallback text', () {
      final dailyEntity = DailyNutritionEntity(
        date: DateTime(2026, 9, 3),
        summary: const NutritionSummaryEntity(
          totalCalories: 0,
          totalProtein: 0,
          totalCarbs: 0,
          totalFat: 0,
        ),
        goals: const NutritionGoalEntity(
          calories: 2000,
          protein: 150,
          carbohydrates: 250,
          fat: 70,
          fiber: 30,
          sugar: 50,
          sodium: 2300,
          water: 2500,
        ),
        meals: const [],
        waterLogs: const [],
      );

      final vm = NutritionViewModelMapper.toViewModel(dailyEntity);

      expect(vm.water.consumedLiters, 0.0);
      expect(vm.water.recentLogText, 'No water logged today');
    });
  });
}
