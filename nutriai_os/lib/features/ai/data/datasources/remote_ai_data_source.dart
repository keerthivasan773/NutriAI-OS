import 'package:dio/dio.dart';
import '../../../../core/network/api_client.dart';
import '../dtos/meal_analysis_dto.dart';
import '../dtos/workout_recommendation_dto.dart';

abstract class RemoteAiDataSource {
  Future<MealAnalysisDto> analyzeMealPhoto(List<int> bytes, String filename);

  Future<WorkoutRecommendationDto> generateWorkoutRecommendation({
    String? focus,
    int? durationMinutes,
    List<String>? availableEquipment,
    String? notes,
  });
}

class RemoteAiDataSourceImpl implements RemoteAiDataSource {
  RemoteAiDataSourceImpl(this._apiClient);

  final ApiClient _apiClient;

  static const String _analyzeMealEndpoint = '/ai/nutrition/analyze-meal';
  static const String _workoutCoachEndpoint = '/ai/workout/coach';

  @override
  Future<MealAnalysisDto> analyzeMealPhoto(
    List<int> bytes,
    String filename,
  ) async {
    final formData = FormData.fromMap({
      'image': MultipartFile.fromBytes(
        bytes,
        filename: filename,
      ),
    });

    final response = await _apiClient.post<Map<String, dynamic>>(
      _analyzeMealEndpoint,
      data: formData,
    );

    return MealAnalysisDto.fromJson(response.data!);
  }

  @override
  Future<WorkoutRecommendationDto> generateWorkoutRecommendation({
    String? focus,
    int? durationMinutes,
    List<String>? availableEquipment,
    String? notes,
  }) async {
    final payload = <String, dynamic>{
      if (focus != null) 'focus': focus,
      if (durationMinutes != null) 'durationMinutes': durationMinutes,
      if (availableEquipment != null) 'availableEquipment': availableEquipment,
      if (notes != null) 'notes': notes,
    };

    final response = await _apiClient.post<Map<String, dynamic>>(
      _workoutCoachEndpoint,
      data: payload,
    );

    return WorkoutRecommendationDto.fromJson(response.data!);
  }
}

class MockRemoteAiDataSourceImpl implements RemoteAiDataSource {
  @override
  Future<MealAnalysisDto> analyzeMealPhoto(
    List<int> bytes,
    String filename,
  ) async {
    return const MealAnalysisDto(
      mealName: 'Grilled Chicken Salad',
      mealType: 'LUNCH',
      foods: [
        DetectedFoodDto(
          name: 'Grilled Chicken Breast',
          estimatedQuantity: 150,
          unit: 'g',
          calories: 240,
          protein: 46,
          carbs: 0,
          fat: 5,
          confidence: 0.95,
        ),
        DetectedFoodDto(
          name: 'Mixed Green Salad',
          estimatedQuantity: 100,
          unit: 'g',
          calories: 30,
          protein: 2,
          carbs: 5,
          fat: 0.5,
          confidence: 0.90,
        ),
      ],
      totalCalories: 270,
      totalProtein: 48,
      totalCarbs: 5,
      totalFat: 5.5,
      confidence: 0.92,
      notes: 'Estimated from visible ingredients',
    );
  }

  @override
  Future<WorkoutRecommendationDto> generateWorkoutRecommendation({
    String? focus,
    int? durationMinutes,
    List<String>? availableEquipment,
    String? notes,
  }) async {
    return WorkoutRecommendationDto(
      title: 'Upper Body Strength Focus',
      summary:
          'A progressive upper-body session targeting chest, back, and shoulders based on your training history.',
      focus: focus ?? 'STRENGTH',
      estimatedDurationMinutes: durationMinutes ?? 45,
      exercises: const [
        RecommendedExerciseDto(
          name: 'Barbell Bench Press',
          muscleGroup: 'Chest',
          equipment: 'Barbell',
          movementPattern: 'Push',
          recommendedSets: 4,
          recommendedReps: '6-8',
          targetRpe: 8.0,
          restSeconds: 120,
          reasoning:
              'Selected based on your recent chest pressing volume and strength target.',
        ),
        RecommendedExerciseDto(
          name: 'Bent Over Barbell Row',
          muscleGroup: 'Back',
          equipment: 'Barbell',
          movementPattern: 'Pull',
          recommendedSets: 4,
          recommendedReps: '8-10',
          targetRpe: 8.0,
          restSeconds: 120,
          reasoning: 'Provides antagonist balance for chest pressing.',
        ),
      ],
      progressionNotes: const [
        'Increase weight by 2.5kg only if all sets meet target RPE.',
      ],
      safetyWarnings: const [
        'Ensure thorough shoulder warm-up prior to heavy sets.',
      ],
      confidence: 0.94,
    );
  }
}
