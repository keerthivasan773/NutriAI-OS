import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/workout/domain/entities/exercise_set_entity.dart';
import 'package:nutriai_os/features/workout/domain/entities/exercise_entity.dart';
import 'package:nutriai_os/features/workout/domain/entities/workout_session_entity.dart';

void main() {
  test(
    'WorkoutSessionEntity deep equality checks nested children correctly',
    () {
      const set1 = ExerciseSetEntity(
        id: 's1',
        setNumber: 1,
        weight: 100,
        reps: 5,
        isCompleted: true,
      );
      const set2 = ExerciseSetEntity(
        id: 's1',
        setNumber: 1,
        weight: 100,
        reps: 5,
        isCompleted: true,
      );
      expect(set1, set2);

      const ex1 = ExerciseEntity(
        id: 'e1',
        name: 'Bench',
        muscleGroup: 'Chest',
        equipment: 'Barbell',
        movementPattern: 'Push',
        sets: [set1],
      );
      const ex2 = ExerciseEntity(
        id: 'e1',
        name: 'Bench',
        muscleGroup: 'Chest',
        equipment: 'Barbell',
        movementPattern: 'Push',
        sets: [set2],
      );
      expect(ex1, ex2);

      final w1 = WorkoutSessionEntity(
        id: 'w1',
        workoutId: 't1',
        workoutName: 'Push Day',
        date: DateTime(2026),
        duration: 60,
        caloriesBurned: 300,
        exercises: const [ex1],
      );
      final w2 = WorkoutSessionEntity(
        id: 'w1',
        workoutId: 't1',
        workoutName: 'Push Day',
        date: DateTime(2026),
        duration: 60,
        caloriesBurned: 300,
        exercises: const [ex2],
      );
      expect(w1, w2);
    },
  );
}
