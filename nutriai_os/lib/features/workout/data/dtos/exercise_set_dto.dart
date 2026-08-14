class ExerciseSetDTO {
  ExerciseSetDTO({
    required this.id,
    required this.setNumber,
    required this.weight,
    required this.reps,
    this.rpe,
    required this.isCompleted,
  });

  factory ExerciseSetDTO.fromJson(Map<String, dynamic> json) => ExerciseSetDTO(
        id: json['id'] as String,
        setNumber: json['setNumber'] as int,
        weight: (json['weight'] as num).toDouble(),
        reps: json['reps'] as int,
        rpe: json['rpe'] != null ? (json['rpe'] as num).toDouble() : null,
        isCompleted: json['isCompleted'] as bool,
      );
  final String id;
  final int setNumber;
  final double weight;
  final int reps;
  final double? rpe;
  final bool isCompleted;

  Map<String, dynamic> toJson() => {
        'id': id,
        'setNumber': setNumber,
        'weight': weight,
        'reps': reps,
        if (rpe != null) 'rpe': rpe,
        'isCompleted': isCompleted,
      };
}
