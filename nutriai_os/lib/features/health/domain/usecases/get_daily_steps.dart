import '../repositories/health_repository.dart';

class GetDailySteps {
  GetDailySteps(this._repository);

  final HealthRepository _repository;

  Future<int> call(DateTime date) {
    final startOfDay = DateTime(date.year, date.month, date.day);
    final endOfDay = DateTime(date.year, date.month, date.day, 23, 59, 59);
    return _repository.getSteps(startDate: startOfDay, endDate: endOfDay);
  }
}
