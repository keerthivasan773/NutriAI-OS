import 'exercise_set_dto.dart';

class ExerciseDTO {
  ExerciseDTO({
    required this.id,
    required this.name,
    required this.muscleGroup,
    required this.equipment,
    required this.movementPattern,
    this.notes,
    required this.sets,
  });

  factory ExerciseDTO.fromJson(Map<String, dynamic> json) => ExerciseDTO(
        id: json['id'] as String,
        name: json['name'] as String,
        muscleGroup: json['muscleGroup'] as String,
        equipment: json['equipment'] as String,
        movementPattern: json['movementPattern'] as String,
        notes: json['notes'] as String?,
        sets: (json['sets'] as List<dynamic>)
            .map((e) => ExerciseSetDTO.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
  final String id;
  final String name;
  final String muscleGroup;
  final String equipment;
  final String movementPattern;
  final String? notes;
  final List<ExerciseSetDTO> sets;

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'muscleGroup': muscleGroup,
        'equipment': equipment,
        'movementPattern': movementPattern,
        if (notes != null) 'notes': notes,
        'sets': sets.map((e) => e.toJson()).toList(),
      };
}
