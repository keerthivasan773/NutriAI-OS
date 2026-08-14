import 'package:equatable/equatable.dart';

class WeeklySummaryEntity extends Equatable {
  const WeeklySummaryEntity({required this.summaryText});
  final String summaryText;

  @override
  List<Object?> get props => [summaryText];
}
