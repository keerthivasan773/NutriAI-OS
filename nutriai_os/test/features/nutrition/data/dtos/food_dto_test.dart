import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/nutrition/data/dtos/food_dto.dart';

void main() {
  group('FoodDTO Tests', () {
    test('toJson serializes carbohydrates as carbs and does not include carbohydrates key', () {
      const dto = FoodDTO(
        id: 'food_1',
        name: 'Oats',
        calories: 150.0,
        protein: 5.0,
        carbohydrates: 27.0,
        fat: 3.0,
        servingSize: 40.0,
        servingUnit: 'g',
      );

      final json = dto.toJson();

      expect(json['carbs'], equals(27.0));
      expect(json.containsKey('carbohydrates'), isFalse);
      expect(json['name'], equals('Oats'));
      expect(json['calories'], equals(150.0));
    });

    test('fromJson parses both carbs and carbohydrates keys correctly', () {
      final jsonWithCarbs = {
        'id': 'food_1',
        'name': 'Banana',
        'calories': 105.0,
        'protein': 1.3,
        'carbs': 27.0,
        'fat': 0.3,
        'servingSize': 118.0,
        'servingUnit': 'g',
      };

      final dto1 = FoodDTO.fromJson(jsonWithCarbs);
      expect(dto1.carbohydrates, equals(27.0));

      final jsonWithCarbohydrates = {
        'id': 'food_2',
        'name': 'Apple',
        'calories': 95.0,
        'protein': 0.5,
        'carbohydrates': 25.0,
        'fat': 0.3,
        'servingSize': 182.0,
        'servingUnit': 'g',
      };

      final dto2 = FoodDTO.fromJson(jsonWithCarbohydrates);
      expect(dto2.carbohydrates, equals(25.0));
    });
  });
}
