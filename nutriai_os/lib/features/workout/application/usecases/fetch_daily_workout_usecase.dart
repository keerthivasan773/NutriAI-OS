import 'package:fpdart/fpdart.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/repositories/workout_repository.dart';
import '../../domain/entities/workout_session_entity.dart';

class FetchDailyWorkoutUseCase {
  FetchDailyWorkoutUseCase(this._repo);
  final WorkoutRepository _repo;
  Future<Either<AppException, WorkoutSessionEntity>> execute(
    DateTime date, {
    bool forceRefresh = false,
  }) {
    return _repo.fetchDailyWorkout(date, forceRefresh: forceRefresh);
  }
}
