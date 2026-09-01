import 'package:equatable/equatable.dart';

class WorkoutGoalViewModel extends Equatable {
  const WorkoutGoalViewModel({
    required this.id,
    required this.title,
    required this.targetValue,
    required this.currentValue,
    required this.unit,
    required this.progress,
    required this.label,
  });

  factory WorkoutGoalViewModel.fromValues({
    required String id,
    required String title,
    required double targetValue,
    required double currentValue,
    required String unit,
  }) {
    final double safeProgress;
    if (targetValue <= 0 || targetValue.isNaN || targetValue.isInfinite) {
      safeProgress = 0.0;
    } else {
      final ratio = currentValue / targetValue;
      if (ratio.isNaN || ratio.isInfinite) {
        safeProgress = 0.0;
      } else {
        safeProgress = ratio.clamp(0.0, 1.0);
      }
    }

    final percentage = (safeProgress * 100).toInt();
    final displayTitle = title.trim().isNotEmpty ? title.trim() : 'Goal';
    final label = '$percentage% of $displayTitle';

    return WorkoutGoalViewModel(
      id: id,
      title: title,
      targetValue: targetValue,
      currentValue: currentValue,
      unit: unit,
      progress: safeProgress,
      label: label,
    );
  }

  final String id;
  final String title;
  final double targetValue;
  final double currentValue;
  final String unit;
  final double progress;
  final String label;

  @override
  List<Object?> get props => [
        id,
        title,
        targetValue,
        currentValue,
        unit,
        progress,
        label,
      ];
}
