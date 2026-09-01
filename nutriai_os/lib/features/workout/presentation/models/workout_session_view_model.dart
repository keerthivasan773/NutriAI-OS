import 'package:equatable/equatable.dart';
import 'exercise_view_model.dart';
import 'workout_goal_view_model.dart';

class WorkoutSessionViewModel extends Equatable {
  const WorkoutSessionViewModel({
    required this.workoutName,
    required this.duration,
    required this.progress,
    required this.exercises,
    this.goal,
    this.userName,
  });

  final String workoutName;
  final Duration duration;
  final double progress;
  final List<ExerciseViewModel> exercises;
  final WorkoutGoalViewModel? goal;
  final String? userName;

  @override
  List<Object?> get props => [
        workoutName,
        duration,
        progress,
        exercises,
        goal,
        userName,
      ];
}
