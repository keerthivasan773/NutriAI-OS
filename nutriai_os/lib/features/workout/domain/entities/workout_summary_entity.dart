import 'package:equatable/equatable.dart';

class WorkoutSummaryEntity extends Equatable {
  const WorkoutSummaryEntity({
    required this.totalWorkouts,
    required this.totalDuration,
    required this.totalVolume,
  });
  final int totalWorkouts;
  final int totalDuration;
  final double totalVolume;
  @override
  List<Object?> get props => [totalWorkouts, totalDuration, totalVolume];
}
