import 'package:equatable/equatable.dart';

class WaterEntity extends Equatable {
  const WaterEntity({
    required this.amount,
    required this.unit,
    required this.timestamp,
  });
  final double amount;
  final String unit;
  final DateTime timestamp;

  @override
  List<Object?> get props => [amount, unit, timestamp];
}
