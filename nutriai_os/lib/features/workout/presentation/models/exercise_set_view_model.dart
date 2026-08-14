class ExerciseSetViewModel {
  const ExerciseSetViewModel({
    required this.setNumber,
    required this.weight,
    required this.reps,
    required this.isCompleted,
  });
  final int setNumber;
  final double weight;
  final int reps;
  final bool isCompleted;
}
