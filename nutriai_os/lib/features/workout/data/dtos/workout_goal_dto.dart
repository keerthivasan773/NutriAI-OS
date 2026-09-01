class WorkoutGoalDTO {
  const WorkoutGoalDTO({
    required this.id,
    required this.title,
    required this.targetValue,
    required this.currentValue,
    required this.unit,
  });

  factory WorkoutGoalDTO.fromJson(Map<String, dynamic> json) {
    final data = json['data'] is Map<String, dynamic>
        ? json['data'] as Map<String, dynamic>
        : json;

    return WorkoutGoalDTO(
      id: (data['id'] as String?) ?? '',
      title: (data['title'] as String?) ?? '',
      targetValue: (data['targetValue'] as num?)?.toDouble() ??
          (data['target_value'] as num?)?.toDouble() ??
          0.0,
      currentValue: (data['currentValue'] as num?)?.toDouble() ??
          (data['current_value'] as num?)?.toDouble() ??
          0.0,
      unit: (data['unit'] as String?) ?? '',
    );
  }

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
