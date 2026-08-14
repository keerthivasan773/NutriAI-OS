import 'personal_record_view_model.dart';

class PersonalRecordDummyData {
  static final records = [
    PersonalRecordViewModel(
      exercise: 'Bench Press',
      record: '100 kg x 1',
      date: DateTime.now().subtract(const Duration(days: 2)),
      trend: 'up',
    ),
    PersonalRecordViewModel(
      exercise: 'Deadlift',
      record: '180 kg x 1',
      date: DateTime.now().subtract(const Duration(days: 10)),
      trend: 'up',
    ),
    PersonalRecordViewModel(
      exercise: 'Squat',
      record: '140 kg x 3',
      date: DateTime.now().subtract(const Duration(days: 15)),
      trend: 'neutral',
    ),
  ];
}
