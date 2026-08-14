import 'package:fpdart/fpdart.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/repositories/workout_repository.dart';
import '../../domain/entities/workout_goal_entity.dart';

class FetchWorkoutGoalsUseCase {
  FetchWorkoutGoalsUseCase(this._repo);
  final WorkoutRepository _repo;
  Future<Either<AppException, List<WorkoutGoalEntity>>> execute({
    bool forceRefresh = false,
  }) {
    return _repo.fetchWorkoutGoals(forceRefresh: forceRefresh);
  }
}
