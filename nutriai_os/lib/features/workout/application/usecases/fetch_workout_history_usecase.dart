import 'package:fpdart/fpdart.dart';
import 'package:flutter/material.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/repositories/workout_repository.dart';
import '../../domain/entities/workout_session_entity.dart';

class FetchWorkoutHistoryUseCase {
  FetchWorkoutHistoryUseCase(this._repo);
  final WorkoutRepository _repo;
  Future<Either<AppException, List<WorkoutSessionEntity>>> execute(
    DateTimeRange range, {
    bool forceRefresh = false,
  }) {
    return _repo.fetchWorkoutHistory(range, forceRefresh: forceRefresh);
  }
}
