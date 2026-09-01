import 'dart:async';
import '../dtos/workout_session_dto.dart';
import '../dtos/exercise_dto.dart';
import '../dtos/exercise_set_dto.dart';
import '../dtos/workout_goal_dto.dart';

class MockWorkoutService {
  MockWorkoutService({
    this.latencyMs = 1500,
    this.shouldFail = false,
    this.isEmpty = false,
    this.exerciseCount = 2,
    this.isCompleted = false,
  });
  final int latencyMs;
  final bool shouldFail;
  final bool isEmpty;
  final int exerciseCount;
  final bool isCompleted;

  Future<WorkoutSessionDTO> getDailyWorkout(DateTime date) async {
    await Future.delayed(Duration(milliseconds: latencyMs));
    if (shouldFail) throw Exception('Failed to load daily workout');
    if (isEmpty) throw Exception('No workout scheduled'); // or return empty DTO

    final exercises = List.generate(
      exerciseCount,
      (i) => ExerciseDTO(
        id: 'e$i',
        name: 'Exercise $i',
        muscleGroup: 'Group $i',
        equipment: 'Barbell',
        movementPattern: 'Push',
        sets: [
          ExerciseSetDTO(
            id: 's1',
            setNumber: 1,
            weight: 100,
            reps: 10,
            isCompleted: isCompleted,
          ),
          ExerciseSetDTO(
            id: 's2',
            setNumber: 2,
            weight: 100,
            reps: 8,
            isCompleted: isCompleted,
          ),
        ],
      ),
    );

    return WorkoutSessionDTO(
      id: 'session1',
      workoutId: 'w1',
      workoutName: 'Daily Push',
      date: date.toIso8601String(),
      duration: 60,
      caloriesBurned: 350,
      exercises: exercises,
    );
  }

  Future<List<WorkoutSessionDTO>> getWorkoutHistory(
    DateTime start,
    DateTime end,
  ) async {
    await Future.delayed(Duration(milliseconds: latencyMs));
    if (shouldFail) throw Exception('Failed to load history');
    if (isEmpty) return [];
    return [await getDailyWorkout(DateTime.now())];
  }

  Future<List<WorkoutGoalDTO>> getWorkoutGoals() async {
    await Future.delayed(Duration(milliseconds: latencyMs));
    if (shouldFail) throw Exception('Failed to load goals');
    if (isEmpty) return [];
    return const [
      WorkoutGoalDTO(
        id: 'g1',
        title: 'Volume',
        targetValue: 15000,
        currentValue: 12500,
        unit: 'kg',
      ),
    ];
  }

  Future<void> logWorkout(WorkoutSessionDTO session) async {
    await Future.delayed(Duration(milliseconds: latencyMs));
    if (shouldFail) throw Exception('Failed to log workout');
  }

  Future<void> completeWorkout(String sessionId) async {
    await Future.delayed(Duration(milliseconds: latencyMs));
    if (shouldFail) throw Exception('Failed to complete workout');
  }
}
