import 'package:equatable/equatable.dart';

class MetricEntity extends Equatable {
  const MetricEntity({
    required this.title,
    required this.value,
    required this.unit,
    required this.iconCode,
    this.trend,
    this.limit,
  });
  final String title;
  final double value;
  final String unit;
  final String iconCode;
  final String? trend;
  final double? limit;

  @override
  List<Object?> get props => [title, value, unit, iconCode, trend, limit];
}
