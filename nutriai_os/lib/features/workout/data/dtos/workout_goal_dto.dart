class WorkoutGoalDTO {
  WorkoutGoalDTO({
    required this.id,
    required this.title,
    required this.targetValue,
    required this.currentValue,
    required this.unit,
  });

  factory WorkoutGoalDTO.fromJson(Map<String, dynamic> json) => WorkoutGoalDTO(
        id: json['id'] as String,
        title: json['title'] as String,
        targetValue: (json['targetValue'] as num).toDouble(),
        currentValue: (json['currentValue'] as num).toDouble(),
        unit: json['unit'] as String,
      );
  final String id;
  final String title;
  final double targetValue;
  final double currentValue;
  final String unit;

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        'targetValue': targetValue,
        'currentValue': currentValue,
        'unit': unit,
      };
}
