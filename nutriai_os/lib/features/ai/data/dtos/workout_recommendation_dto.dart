class RecommendedExerciseDto {
  const RecommendedExerciseDto({
    required this.name,
    required this.muscleGroup,
    required this.equipment,
    required this.movementPattern,
    required this.recommendedSets,
    required this.recommendedReps,
    this.targetRpe,
    required this.restSeconds,
    required this.reasoning,
  });

  factory RecommendedExerciseDto.fromJson(Map<String, dynamic> json) {
    return RecommendedExerciseDto(
      name: json['name'] as String? ?? 'Exercise',
      muscleGroup: json['muscleGroup'] as String? ?? 'General',
      equipment: json['equipment'] as String? ?? 'Bodyweight',
      movementPattern: json['movementPattern'] as String? ?? 'General',
      recommendedSets: (json['recommendedSets'] as num?)?.toInt() ?? 3,
      recommendedReps: json['recommendedReps'] as String? ?? '8-12',
      targetRpe: (json['targetRpe'] as num?)?.toDouble(),
      restSeconds: (json['restSeconds'] as num?)?.toInt() ?? 90,
      reasoning: json['reasoning'] as String? ?? 'Selected for your goal.',
    );
  }

  final String name;
  final String muscleGroup;
  final String equipment;
  final String movementPattern;
  final int recommendedSets;
  final String recommendedReps;
  final double? targetRpe;
  final int restSeconds;
  final String reasoning;

  Map<String, dynamic> toJson() {
    return {
      'name': name,
      'muscleGroup': muscleGroup,
      'equipment': equipment,
      'movementPattern': movementPattern,
      'recommendedSets': recommendedSets,
      'recommendedReps': recommendedReps,
      'targetRpe': targetRpe,
      'restSeconds': restSeconds,
      'reasoning': reasoning,
    };
  }
}

class WorkoutRecommendationDto {
  const WorkoutRecommendationDto({
    required this.title,
    required this.summary,
    required this.focus,
    required this.estimatedDurationMinutes,
    required this.exercises,
    required this.progressionNotes,
    required this.safetyWarnings,
    required this.confidence,
  });

  factory WorkoutRecommendationDto.fromJson(Map<String, dynamic> json) {
    final rawExercises = json['exercises'] as List<dynamic>? ?? [];
    final exercisesList = rawExercises
        .map((e) => RecommendedExerciseDto.fromJson(e as Map<String, dynamic>))
        .toList();

    final rawNotes = json['progressionNotes'] as List<dynamic>? ?? [];
    final notesList = rawNotes.map((e) => e.toString()).toList();

    final rawWarnings = json['safetyWarnings'] as List<dynamic>? ?? [];
    final warningsList = rawWarnings.map((e) => e.toString()).toList();

    return WorkoutRecommendationDto(
      title: json['title'] as String? ?? 'Workout Recommendation',
      summary: json['summary'] as String? ?? 'A personalized workout session.',
      focus: json['focus'] as String? ?? 'GENERAL',
      estimatedDurationMinutes:
          (json['estimatedDurationMinutes'] as num?)?.toInt() ?? 45,
      exercises: exercisesList,
      progressionNotes: notesList,
      safetyWarnings: warningsList,
      confidence: (json['confidence'] as num?)?.toDouble() ?? 0.9,
    );
  }

  final String title;
  final String summary;
  final String focus;
  final int estimatedDurationMinutes;
  final List<RecommendedExerciseDto> exercises;
  final List<String> progressionNotes;
  final List<String> safetyWarnings;
  final double confidence;

  Map<String, dynamic> toJson() {
    return {
      'title': title,
      'summary': summary,
      'focus': focus,
      'estimatedDurationMinutes': estimatedDurationMinutes,
      'exercises': exercises.map((e) => e.toJson()).toList(),
      'progressionNotes': progressionNotes,
      'safetyWarnings': safetyWarnings,
      'confidence': confidence,
    };
  }
}
