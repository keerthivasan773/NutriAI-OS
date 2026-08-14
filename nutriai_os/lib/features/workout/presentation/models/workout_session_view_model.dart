import 'exercise_view_model.dart';

class WorkoutSessionViewModel {
  const WorkoutSessionViewModel({
    required this.workoutName,
    required this.duration,
    required this.progress,
    required this.exercises,
  });
  final String workoutName;
  final Duration duration;
  final double progress;
  final List<ExerciseViewModel> exercises;
}
