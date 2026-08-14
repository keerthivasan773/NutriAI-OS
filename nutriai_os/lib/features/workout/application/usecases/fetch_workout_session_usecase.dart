import 'package:fpdart/fpdart.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/repositories/workout_repository.dart';
import '../../domain/entities/workout_session_entity.dart';

class FetchWorkoutSessionUseCase {
  FetchWorkoutSessionUseCase(this._repo);
  final WorkoutRepository _repo;
  Future<Either<AppException, WorkoutSessionEntity>> execute(
    String sessionId, {
    bool forceRefresh = false,
  }) {
    return _repo.fetchWorkoutSession(
      sessionId,
      forceRefresh: forceRefresh,
    );
  }
}
