import 'package:fpdart/fpdart.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/repositories/workout_repository.dart';
import '../../domain/entities/workout_session_entity.dart';

class LogWorkoutUseCase {
  LogWorkoutUseCase(this._repo);
  final WorkoutRepository _repo;
  Future<Either<AppException, void>> execute(WorkoutSessionEntity session) =>
      _repo.logWorkout(session);
}
