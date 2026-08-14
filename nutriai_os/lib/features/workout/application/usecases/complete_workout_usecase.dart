import 'package:fpdart/fpdart.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/repositories/workout_repository.dart';

class CompleteWorkoutUseCase {
  CompleteWorkoutUseCase(this._repo);
  final WorkoutRepository _repo;
  Future<Either<AppException, void>> execute(String sessionId) =>
      _repo.completeWorkout(sessionId);
}
