class WorkoutDTO {
  WorkoutDTO({
    required this.id,
    required this.name,
    required this.description,
    required this.difficulty,
  });

  factory WorkoutDTO.fromJson(Map<String, dynamic> json) => WorkoutDTO(
        id: json['id'] as String,
        name: json['name'] as String,
        description: json['description'] as String,
        difficulty: json['difficulty'] as String,
      );
  final String id;
  final String name;
  final String description;
  final String difficulty;

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'description': description,
        'difficulty': difficulty,
      };
}
