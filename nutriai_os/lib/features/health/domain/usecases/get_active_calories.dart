import '../repositories/health_repository.dart';

class GetActiveCalories {
  GetActiveCalories(this._repository);

  final HealthRepository _repository;

  Future<double> call(DateTime date) {
    final startOfDay = DateTime(date.year, date.month, date.day);
    final endOfDay = DateTime(date.year, date.month, date.day, 23, 59, 59);
    return _repository.getActiveCalories(
      startDate: startOfDay,
      endDate: endOfDay,
    );
  }
}
