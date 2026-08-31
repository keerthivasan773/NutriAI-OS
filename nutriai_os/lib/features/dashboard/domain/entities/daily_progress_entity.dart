import 'package:equatable/equatable.dart';

class DailyProgressEntity extends Equatable {
  const DailyProgressEntity({
    required this.caloriesConsumed,
    required this.caloriesGoal,
  });

  final double caloriesConsumed;
  final double caloriesGoal;

  @override
  List<Object?> get props => [caloriesConsumed, caloriesGoal];
}
