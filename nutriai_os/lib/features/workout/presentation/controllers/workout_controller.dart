import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import 'workout_state.dart';
import '../../application/usecases/fetch_daily_workout_usecase.dart';
import '../../application/usecases/fetch_workout_goals_usecase.dart';
import '../../application/usecases/log_workout_usecase.dart';
import '../../application/usecases/complete_workout_usecase.dart';
import '../mappers/workout_view_model_mapper.dart';
import '../../domain/entities/workout_session_entity.dart';
import '../models/workout_goal_view_model.dart';

class WorkoutController extends StateNotifier<WorkoutState> {
  WorkoutController({
    required FetchDailyWorkoutUseCase fetchDailyWorkout,
    required FetchWorkoutGoalsUseCase fetchGoals,
    required LogWorkoutUseCase logWorkout,
    required CompleteWorkoutUseCase completeWorkout,
    this.userName,
  })  : _fetchDailyWorkout = fetchDailyWorkout,
        _fetchGoals = fetchGoals,
        _logWorkout = logWorkout,
        _completeWorkout = completeWorkout,
        super(const WorkoutState.initial());

  final FetchDailyWorkoutUseCase _fetchDailyWorkout;
  final FetchWorkoutGoalsUseCase _fetchGoals;
  final LogWorkoutUseCase _logWorkout;
  final CompleteWorkoutUseCase _completeWorkout;
  final String? userName;

  Future<void> load({DateTime? date}) async {
    final targetDate = date ?? DateTime.now();
    state = const WorkoutState.loading();

    final sessionResult = await _fetchDailyWorkout.execute(targetDate);
    final activeGoal = await _fetchActiveGoal();

    state = sessionResult.fold(
      (error) {
        if (_isNotFoundError(error)) {
          return const WorkoutState.empty();
        }
        return WorkoutState.error(error);
      },
      (entity) {
        if (entity.exercises.isEmpty) {
          return const WorkoutState.empty();
        }
        return WorkoutState.loaded(
          WorkoutViewModelMapper.toSessionViewModel(
            entity,
            goal: activeGoal,
            userName: userName,
          ),
        );
      },
    );
  }

  Future<void> refresh({DateTime? date}) async {
    final targetDate = date ?? DateTime.now();
    final session = state.mapOrNull(
      loaded: (s) => s.session,
      refreshing: (s) => s.session,
    );

    if (session == null) {
      await load(date: targetDate);
      return;
    }

    state = WorkoutState.refreshing(session);

    final sessionResult = await _fetchDailyWorkout.execute(
      targetDate,
      forceRefresh: true,
    );
    final activeGoal = await _fetchActiveGoal(forceRefresh: true);

    state = sessionResult.fold(
      (error) {
        if (_isNotFoundError(error)) {
          return const WorkoutState.empty();
        }
        return WorkoutState.error(error);
      },
      (entity) {
        if (entity.exercises.isEmpty) {
          return const WorkoutState.empty();
        }
        return WorkoutState.loaded(
          WorkoutViewModelMapper.toSessionViewModel(
            entity,
            goal: activeGoal,
            userName: userName,
          ),
        );
      },
    );
  }

  Future<WorkoutGoalViewModel?> _fetchActiveGoal({
    bool forceRefresh = false,
  }) async {
    final goalsResult = await _fetchGoals.execute(forceRefresh: forceRefresh);
    return goalsResult.fold(
      (_) => null,
      (goals) {
        if (goals.isEmpty) return null;
        return WorkoutViewModelMapper.toGoalViewModel(goals.first);
      },
    );
  }

  bool _isNotFoundError(AppException error) {
    if (error is ServerException) {
      if (error.code == '404') return true;
      final msg = error.message.toLowerCase();
      if (msg.contains('no workout session found') ||
          msg.contains('resource not found') ||
          msg.contains('not found')) {
        return true;
      }
    }
    return false;
  }

  Future<void> startWorkout(WorkoutSessionEntity session) async {
    await _logWorkout.execute(session);
  }

  Future<void> completeWorkout(String sessionId) async {
    await _completeWorkout.execute(sessionId);
  }
}
