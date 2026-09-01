import 'package:fpdart/fpdart.dart';
import 'package:flutter/material.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../../domain/repositories/workout_repository.dart';
import '../../domain/entities/workout_session_entity.dart';
import '../../domain/entities/workout_goal_entity.dart';
import '../datasources/remote_workout_data_source.dart';
import '../datasources/local_workout_data_source.dart';
import '../mappers/workout_mapper.dart';

class WorkoutRepositoryImpl implements WorkoutRepository {
  WorkoutRepositoryImpl(this._remote, this._local);
  final RemoteWorkoutDataSource _remote;
  final LocalWorkoutDataSource _local;

  @override
  Future<Either<AppException, WorkoutSessionEntity>> fetchDailyWorkout(
    DateTime date, {
    bool forceRefresh = false,
  }) async {
    try {
      if (!forceRefresh) {
        final cached = await _local.fetchDailyWorkout(date);
        if (cached != null) return right(WorkoutMapper.toEntity(cached));
      }

      final dto = await _remote.fetchDailyWorkout(date);
      await _local.saveDailyWorkout(date, dto);
      return right(WorkoutMapper.toEntity(dto));
    } on AppException catch (e) {
      final cached = await _local.fetchDailyWorkout(date);
      if (cached != null) return right(WorkoutMapper.toEntity(cached));
      return left(e);
    } catch (e) {
      final cached = await _local.fetchDailyWorkout(date);
      if (cached != null) return right(WorkoutMapper.toEntity(cached));
      return left(ServerException(e.toString()));
    }
  }

  @override
  Future<Either<AppException, List<WorkoutSessionEntity>>> fetchWorkoutHistory(
    DateTimeRange range, {
    bool forceRefresh = false,
  }) async {
    try {
      if (!forceRefresh) {
        final cached = await _local.fetchWorkoutHistory(range);
        if (cached.isNotEmpty) {
          return right(cached.map(WorkoutMapper.toEntity).toList());
        }
      }
      final dtos = await _remote.fetchWorkoutHistory(range);
      for (final dto in dtos) {
        await _local.saveWorkoutSession(dto);
      }
      return right(dtos.map(WorkoutMapper.toEntity).toList());
    } catch (e) {
      final cached = await _local.fetchWorkoutHistory(range);
      if (cached.isNotEmpty) {
        return right(cached.map(WorkoutMapper.toEntity).toList());
      }
      return left(ServerException(e.toString()));
    }
  }

  @override
  Future<Either<AppException, WorkoutSessionEntity>> fetchWorkoutSession(
    String sessionId, {
    bool forceRefresh = false,
  }) async {
    try {
      if (!forceRefresh) {
        final cached = await _local.fetchWorkoutSession(sessionId);
        if (cached != null) return right(WorkoutMapper.toEntity(cached));
      }
      final dto = await _remote.fetchWorkoutSession(sessionId);
      await _local.saveWorkoutSession(dto);
      return right(WorkoutMapper.toEntity(dto));
    } catch (e) {
      final cached = await _local.fetchWorkoutSession(sessionId);
      if (cached != null) return right(WorkoutMapper.toEntity(cached));
      return left(ServerException(e.toString()));
    }
  }

  @override
  Future<Either<AppException, List<WorkoutGoalEntity>>> fetchWorkoutGoals({
    bool forceRefresh = false,
  }) async {
    try {
      if (!forceRefresh) {
        final cached = await _local.fetchWorkoutGoals();
        if (cached.isNotEmpty) {
          return right(cached.map(WorkoutMapper.toGoalEntity).toList());
        }
      }
      final dtos = await _remote.fetchWorkoutGoals();
      await _local.saveWorkoutGoals(dtos);
      return right(dtos.map(WorkoutMapper.toGoalEntity).toList());
    } catch (e) {
      final cached = await _local.fetchWorkoutGoals();
      if (cached.isNotEmpty) {
        return right(cached.map(WorkoutMapper.toGoalEntity).toList());
      }
      return left(ServerException(e.toString()));
    }
  }

  @override
  Future<Either<AppException, void>> logWorkout(
    WorkoutSessionEntity session,
  ) async {
    try {
      await _remote.logWorkout(WorkoutMapper.fromEntity(session));
      return right(null);
    } catch (e) {
      return left(ServerException(e.toString()));
    }
  }

  @override
  Future<Either<AppException, void>> completeWorkout(String sessionId) async {
    try {
      await _remote.completeWorkout(sessionId);
      return right(null);
    } catch (e) {
      return left(ServerException(e.toString()));
    }
  }
}
