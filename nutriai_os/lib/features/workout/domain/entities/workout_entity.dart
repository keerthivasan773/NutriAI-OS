import 'package:equatable/equatable.dart';

class WorkoutEntity extends Equatable {
  const WorkoutEntity({
    required this.id,
    required this.name,
    required this.description,
    required this.difficulty,
  });
  final String id;
  final String name;
  final String description;
  final String difficulty;
  @override
  List<Object?> get props => [id, name, description, difficulty];
}
