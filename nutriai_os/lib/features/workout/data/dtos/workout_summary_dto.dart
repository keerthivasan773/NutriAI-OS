class WorkoutSummaryDTO {
  WorkoutSummaryDTO({
    required this.totalWorkouts,
    required this.totalDuration,
    required this.totalVolume,
  });

  factory WorkoutSummaryDTO.fromJson(Map<String, dynamic> json) =>
      WorkoutSummaryDTO(
        totalWorkouts: json['totalWorkouts'] as int,
        totalDuration: json['totalDuration'] as int,
        totalVolume: (json['totalVolume'] as num).toDouble(),
      );
  final int totalWorkouts;
  final int totalDuration;
  final double totalVolume;

  Map<String, dynamic> toJson() => {
        'totalWorkouts': totalWorkouts,
        'totalDuration': totalDuration,
        'totalVolume': totalVolume,
      };
}
