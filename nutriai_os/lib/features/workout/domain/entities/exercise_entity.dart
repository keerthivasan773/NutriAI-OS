import 'package:equatable/equatable.dart';
import 'exercise_set_entity.dart';

class ExerciseEntity extends Equatable {
  const ExerciseEntity({
    required this.id,
    required this.name,
    required this.muscleGroup,
    required this.equipment,
    required this.movementPattern,
    this.notes,
    required this.sets,
  });
  final String id;
  final String name;
  final String muscleGroup;
  final String equipment;
  final String movementPattern;
  final String? notes;
  final List<ExerciseSetEntity> sets;
  @override
  List<Object?> get props => [
        id,
        name,
        muscleGroup,
        equipment,
        movementPattern,
        notes,
        sets,
      ];
}
