import 'package:equatable/equatable.dart';

class WeeklySummaryEntity extends Equatable {
  final String summaryText;

  const WeeklySummaryEntity({required this.summaryText});

  @override
  List<Object?> get props => [summaryText];
}
