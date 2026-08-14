import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/ai/data/datasources/remote_ai_data_source.dart';

void main() {
  group('RemoteAiDataSource Tests', () {
    late MockRemoteAiDataSourceImpl mockDataSource;

    setUp(() {
      mockDataSource = MockRemoteAiDataSourceImpl();
    });

    test('analyzeMealPhoto returns valid MealAnalysisDto from mock datasource',
        () async {
      final mockBytes = [
        0xFF,
        0xD8,
        0xFF,
        0xE0,
        0x00,
        0x10,
      ]; // Sample JPEG magic bytes
      final result = await mockDataSource.analyzeMealPhoto(
        mockBytes,
        'meal.jpg',
      );

      expect(result.mealName, equals('Grilled Chicken Salad'));
      expect(result.mealType, equals('LUNCH'));
      expect(result.totalCalories, equals(270.0));
      expect(result.foods.length, equals(2));
      expect(result.foods[0].name, equals('Grilled Chicken Breast'));
      expect(result.confidence, equals(0.92));
    });

    test('generateWorkoutRecommendation returns valid WorkoutRecommendationDto',
        () async {
      final result = await mockDataSource.generateWorkoutRecommendation(
        focus: 'STRENGTH',
        durationMinutes: 45,
      );

      expect(result.title, equals('Upper Body Strength Focus'));
      expect(result.focus, equals('STRENGTH'));
      expect(result.estimatedDurationMinutes, equals(45));
      expect(result.exercises.length, equals(2));
      expect(result.exercises[0].name, equals('Barbell Bench Press'));
      expect(result.exercises[0].recommendedSets, equals(4));
      expect(result.confidence, equals(0.94));
    });
  });
}
