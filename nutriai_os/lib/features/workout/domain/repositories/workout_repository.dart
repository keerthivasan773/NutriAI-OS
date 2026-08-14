import 'package:fpdart/fpdart.dart';
import 'package:flutter/material.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../entities/workout_entity.dart';
import '../entities/workout_session_entity.dart';
import '../entities/workout_goal_entity.dart';

abstract class WorkoutRepository {
  Future<Either<AppException, WorkoutEntity>> fetchDailyWorkout(
    DateTime date, {
    bool forceRefresh = false,
  });
  Future<Either<AppException, List<WorkoutSessionEntity>>> fetchWorkoutHistory(
    DateTimeRange range, {
    bool forceRefresh = false,
  });
  Future<Either<AppException, WorkoutSessionEntity>> fetchWorkoutSession(
    String sessionId, {
    bool forceRefresh = false,
  });
  Future<Either<AppException, List<WorkoutGoalEntity>>> fetchWorkoutGoals({
    bool forceRefresh = false,
  });
  Future<Either<AppException, void>> logWorkout(WorkoutSessionEntity session);
  Future<Either<AppException, void>> completeWorkout(String sessionId);
}
