import 'package:equatable/equatable.dart';

class WorkoutGoalEntity extends Equatable {
  const WorkoutGoalEntity({
    required this.id,
    required this.title,
    required this.targetValue,
    required this.currentValue,
    required this.unit,
  });
  final String id;
  final String title;
  final double targetValue;
  final double currentValue;
  final String unit;
  @override
  List<Object?> get props => [id, title, targetValue, currentValue, unit];
}
