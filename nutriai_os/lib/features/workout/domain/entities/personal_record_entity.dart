import 'package:equatable/equatable.dart';

class PersonalRecordEntity extends Equatable {
  const PersonalRecordEntity({
    required this.id,
    required this.exerciseId,
    required this.exerciseName,
    required this.recordType,
    required this.value,
    required this.unit,
    required this.achievedDate,
    this.notes,
  });
  final String id;
  final String exerciseId;
  final String exerciseName;
  final String recordType;
  final double value;
  final String unit;
  final DateTime achievedDate;
  final String? notes;
  @override
  List<Object?> get props => [
        id,
        exerciseId,
        exerciseName,
        recordType,
        value,
        unit,
        achievedDate,
        notes,
      ];
}
