import 'exercise_dto.dart';

class WorkoutSessionDTO {
  WorkoutSessionDTO({
    required this.id,
    required this.workoutId,
    required this.workoutName,
    required this.date,
    required this.duration,
    required this.caloriesBurned,
    this.notes,
    required this.exercises,
  });

  factory WorkoutSessionDTO.fromJson(Map<String, dynamic> json) =>
      WorkoutSessionDTO(
        id: json['id'] as String,
        workoutId: json['workoutId'] as String,
        workoutName: json['workoutName'] as String,
        date: json['date'] as String,
        duration: json['duration'] as int,
        caloriesBurned: (json['caloriesBurned'] as num).toDouble(),
        notes: json['notes'] as String?,
        exercises: (json['exercises'] as List<dynamic>)
            .map((e) => ExerciseDTO.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
  final String id;
  final String workoutId;
  final String workoutName;
  final String date;
  final int duration;
  final double caloriesBurned;
  final String? notes;
  final List<ExerciseDTO> exercises;

  Map<String, dynamic> toJson() => {
        'id': id,
        'workoutId': workoutId,
        'workoutName': workoutName,
        'date': date,
        'duration': duration,
        'caloriesBurned': caloriesBurned,
        if (notes != null) 'notes': notes,
        'exercises': exercises.map((e) => e.toJson()).toList(),
      };
}
