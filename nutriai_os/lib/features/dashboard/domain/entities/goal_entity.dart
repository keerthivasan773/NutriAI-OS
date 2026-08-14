import 'package:equatable/equatable.dart';

class GoalEntity extends Equatable {
  const GoalEntity({
    required this.title,
    required this.subtitle,
    required this.isCompleted,
  });
  final String title;
  final String subtitle;
  final bool isCompleted;

  @override
  List<Object?> get props => [title, subtitle, isCompleted];
}
