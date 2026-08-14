class PersonalRecordViewModel {
  const PersonalRecordViewModel({
    required this.exercise,
    required this.record,
    required this.date,
    required this.trend,
  });
  final String exercise;
  final String record;
  final DateTime date;
  final String trend;
}
