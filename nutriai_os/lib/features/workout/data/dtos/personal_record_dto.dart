class PersonalRecordDTO {
  PersonalRecordDTO({
    required this.id,
    required this.exerciseId,
    required this.exerciseName,
    required this.recordType,
    required this.value,
    required this.unit,
    required this.achievedDate,
    this.notes,
  });

  factory PersonalRecordDTO.fromJson(Map<String, dynamic> json) =>
      PersonalRecordDTO(
        id: json['id'] as String,
        exerciseId: json['exerciseId'] as String,
        exerciseName: json['exerciseName'] as String,
        recordType: json['recordType'] as String,
        value: (json['value'] as num).toDouble(),
        unit: json['unit'] as String,
        achievedDate: json['achievedDate'] as String,
        notes: json['notes'] as String?,
      );
  final String id;
  final String exerciseId;
  final String exerciseName;
  final String recordType;
  final double value;
  final String unit;
  final String achievedDate;
  final String? notes;

  Map<String, dynamic> toJson() => {
        'id': id,
        'exerciseId': exerciseId,
        'exerciseName': exerciseName,
        'recordType': recordType,
        'value': value,
        'unit': unit,
        'achievedDate': achievedDate,
        if (notes != null) 'notes': notes,
      };
}
