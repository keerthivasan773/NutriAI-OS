import 'exercise_dto.dart';

class WorkoutSessionDTO {
  const WorkoutSessionDTO({
    required this.id,
    required this.workoutId,
    required this.workoutName,
    required this.date,
    required this.duration,
    required this.caloriesBurned,
    this.notes,
    required this.exercises,
  });

  factory WorkoutSessionDTO.fromJson(Map<String, dynamic> json) {
    final data = json['data'] is Map<String, dynamic>
        ? json['data'] as Map<String, dynamic>
        : json;

    final rawExercises = data['exercises'];
    final exercisesList = rawExercises is List
        ? rawExercises
            .whereType<Map<String, dynamic>>()
            .map(ExerciseDTO.fromJson)
            .toList()
        : const <ExerciseDTO>[];

    return WorkoutSessionDTO(
      id: (data['id'] as String?) ?? '',
      workoutId: (data['workoutId'] as String?) ??
          (data['workout_id'] as String?) ??
          (data['id'] as String?) ??
          '',
      workoutName: (data['workoutName'] as String?) ??
          (data['workout_name'] as String?) ??
          (data['name'] as String?) ??
          '',
      date: (data['date'] as String?) ?? '',
      duration: (data['duration'] as num?)?.toInt() ?? 0,
      caloriesBurned: (data['caloriesBurned'] as num?)?.toDouble() ??
          (data['calories_burned'] as num?)?.toDouble() ??
          0.0,
      notes: data['notes'] as String?,
      exercises: exercisesList,
    );
  }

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
