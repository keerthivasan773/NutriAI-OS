import '../../domain/entities/workout_session_entity.dart';
import '../../domain/entities/exercise_entity.dart';
import '../../domain/entities/exercise_set_entity.dart';
import '../models/workout_session_view_model.dart';
import '../models/exercise_view_model.dart';
import '../models/exercise_set_view_model.dart';

class WorkoutViewModelMapper {
  static WorkoutSessionViewModel toSessionViewModel(
    WorkoutSessionEntity entity,
  ) {
    return WorkoutSessionViewModel(
      workoutName: entity.workoutName,
      duration: Duration(minutes: entity.duration),
      progress: _calculateProgress(entity),
      exercises: entity.exercises.map(toExerciseViewModel).toList(),
    );
  }

  static ExerciseViewModel toExerciseViewModel(ExerciseEntity entity) {
    return ExerciseViewModel(
      name: entity.name,
      muscleGroup: entity.muscleGroup,
      equipment: entity.equipment,
      sets: entity.sets.map(toSetViewModel).toList(),
    );
  }

  static ExerciseSetViewModel toSetViewModel(ExerciseSetEntity entity) {
    return ExerciseSetViewModel(
      setNumber: entity.setNumber,
      weight: entity.weight,
      reps: entity.reps,
      isCompleted: entity.isCompleted,
    );
  }

  static double _calculateProgress(WorkoutSessionEntity entity) {
    if (entity.exercises.isEmpty) return 0.0;
    int totalSets = 0;
    int completedSets = 0;
    for (var ex in entity.exercises) {
      for (var set in ex.sets) {
        totalSets++;
        if (set.isCompleted) completedSets++;
      }
    }
    return totalSets == 0 ? 0.0 : completedSets / totalSets;
  }
}
