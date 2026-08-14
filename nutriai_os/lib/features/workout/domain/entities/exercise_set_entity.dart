import 'package:equatable/equatable.dart';

class ExerciseSetEntity extends Equatable {
  const ExerciseSetEntity({
    required this.id,
    required this.setNumber,
    required this.weight,
    required this.reps,
    this.rpe,
    required this.isCompleted,
  });
  final String id;
  final int setNumber;
  final double weight;
  final int reps;
  final double? rpe;
  final bool isCompleted;
  @override
  List<Object?> get props => [id, setNumber, weight, reps, rpe, isCompleted];
}
