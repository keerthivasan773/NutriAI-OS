import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/food_dto.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/meal_dto.dart';
import 'package:nutriai_os/features/nutrition/data/mappers/nutrition_mapper.dart';

void main() {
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
}
