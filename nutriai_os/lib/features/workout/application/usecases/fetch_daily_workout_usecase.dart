import 'package:fpdart/fpdart.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/repositories/workout_repository.dart';
import '../../domain/entities/workout_entity.dart';

class FetchDailyWorkoutUseCase {
  FetchDailyWorkoutUseCase(this._repo);
  final WorkoutRepository _repo;
  Future<Either<AppException, WorkoutEntity>> execute(
    DateTime date, {
    bool forceRefresh = false,
  }) {
    return _repo.fetchDailyWorkout(date, forceRefresh: forceRefresh);
  }
}
