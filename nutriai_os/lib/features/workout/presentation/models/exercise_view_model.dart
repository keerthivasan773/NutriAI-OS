import 'exercise_set_view_model.dart';

class ExerciseViewModel {
  const ExerciseViewModel({
    required this.name,
    required this.muscleGroup,
    this.equipment,
    required this.sets,
  });
  final String name;
  final String muscleGroup;
  final String? equipment;
  final List<ExerciseSetViewModel> sets;
}
