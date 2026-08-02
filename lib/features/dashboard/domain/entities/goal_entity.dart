import 'package:equatable/equatable.dart';

class GoalEntity extends Equatable {
  final String title;
  final String subtitle;
  final bool isCompleted;

  const GoalEntity({
    required this.title,
    required this.subtitle,
    required this.isCompleted,
  });

  @override
  List<Object?> get props => [title, subtitle, isCompleted];
}
