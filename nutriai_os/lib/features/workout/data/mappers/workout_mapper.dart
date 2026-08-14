import '../dtos/workout_session_dto.dart';
import '../dtos/exercise_dto.dart';
import '../dtos/exercise_set_dto.dart';
import '../dtos/workout_goal_dto.dart';
import '../../domain/entities/workout_session_entity.dart';
import '../../domain/entities/workout_entity.dart';
import '../../domain/entities/exercise_entity.dart';
import '../../domain/entities/exercise_set_entity.dart';
import '../../domain/entities/workout_goal_entity.dart';

class WorkoutMapper {
  static WorkoutEntity toWorkoutEntity(WorkoutSessionDTO dto) {
    return WorkoutEntity(
      id: dto.workoutId,
      name: dto.workoutName,
      description: dto.notes ?? '',
      difficulty: 'Medium', // Fallback as DTO lacks this
    );
  }

  static WorkoutSessionEntity toEntity(WorkoutSessionDTO dto) {
    return WorkoutSessionEntity(
      id: dto.id,
      workoutId: dto.workoutId,
      workoutName: dto.workoutName,
      date: DateTime.parse(dto.date),
      duration: dto.duration,
      caloriesBurned: dto.caloriesBurned,
      notes: dto.notes,
      exercises: dto.exercises.map(toExerciseEntity).toList(),
    );
  }

  static ExerciseEntity toExerciseEntity(ExerciseDTO dto) {
    return ExerciseEntity(
      id: dto.id,
      name: dto.name,
      muscleGroup: dto.muscleGroup,
      equipment: dto.equipment,
      movementPattern: dto.movementPattern,
      notes: dto.notes,
      sets: dto.sets.map(toSetEntity).toList(),
    );
  }

  static ExerciseSetEntity toSetEntity(ExerciseSetDTO dto) {
    return ExerciseSetEntity(
      id: dto.id,
      setNumber: dto.setNumber,
      weight: dto.weight,
      reps: dto.reps,
      rpe: dto.rpe,
      isCompleted: dto.isCompleted,
    );
  }

  static WorkoutSessionDTO fromEntity(WorkoutSessionEntity entity) {
    return WorkoutSessionDTO(
      id: entity.id,
      workoutId: entity.workoutId,
      workoutName: entity.workoutName,
      date: entity.date.toIso8601String(),
      duration: entity.duration,
      caloriesBurned: entity.caloriesBurned,
      notes: entity.notes,
      exercises: entity.exercises.map(fromExerciseEntity).toList(),
    );
  }

  static ExerciseDTO fromExerciseEntity(ExerciseEntity entity) {
    return ExerciseDTO(
      id: entity.id,
      name: entity.name,
      muscleGroup: entity.muscleGroup,
      equipment: entity.equipment,
      movementPattern: entity.movementPattern,
      notes: entity.notes,
      sets: entity.sets.map(fromSetEntity).toList(),
    );
  }

  static ExerciseSetDTO fromSetEntity(ExerciseSetEntity entity) {
    return ExerciseSetDTO(
      id: entity.id,
      setNumber: entity.setNumber,
      weight: entity.weight,
      reps: entity.reps,
      rpe: entity.rpe,
      isCompleted: entity.isCompleted,
    );
  }

  static WorkoutGoalEntity toGoalEntity(WorkoutGoalDTO dto) {
    return WorkoutGoalEntity(
      id: dto.id,
      title: dto.title,
      targetValue: dto.targetValue,
      currentValue: dto.currentValue,
      unit: dto.unit,
    );
  }
}
