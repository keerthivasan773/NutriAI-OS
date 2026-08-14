import 'package:equatable/equatable.dart';
import 'exercise_entity.dart';

class WorkoutSessionEntity extends Equatable {
  const WorkoutSessionEntity({
    required this.id,
    required this.workoutId,
    required this.workoutName,
    required this.date,
    required this.duration,
    required this.caloriesBurned,
    this.notes,
    required this.exercises,
  });
  final String id;
  final String workoutId;
  final String workoutName;
  final DateTime date;
  final int duration; // in minutes
  final double caloriesBurned;
  final String? notes;
  final List<ExerciseEntity> exercises;
  @override
  List<Object?> get props => [
        id,
        workoutId,
        workoutName,
        date,
        duration,
        caloriesBurned,
        notes,
        exercises,
      ];
}
