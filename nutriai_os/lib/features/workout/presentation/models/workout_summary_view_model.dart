class WorkoutSummaryViewModel {
  const WorkoutSummaryViewModel({
    required this.workoutsCompleted,
    required this.averageDuration,
    required this.weeklyVolume,
  });
  final int workoutsCompleted;
  final int averageDuration;
  final int weeklyVolume;
}
