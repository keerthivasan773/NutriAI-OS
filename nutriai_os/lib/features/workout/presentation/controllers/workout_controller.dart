import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'workout_state.dart';
import '../../application/usecases/fetch_workout_session_usecase.dart';
import '../../application/usecases/log_workout_usecase.dart';
import '../../application/usecases/complete_workout_usecase.dart';
import '../mappers/workout_view_model_mapper.dart';
import '../../domain/entities/workout_session_entity.dart';

class WorkoutController extends StateNotifier<WorkoutState> {
  WorkoutController(this._fetchSession, this._logWorkout, this._completeWorkout)
      : super(const WorkoutState.initial());
  final FetchWorkoutSessionUseCase _fetchSession;
  final LogWorkoutUseCase _logWorkout;
  final CompleteWorkoutUseCase _completeWorkout;

  Future<void> load(String sessionId) async {
    state = const WorkoutState.loading();
    final result = await _fetchSession.execute(sessionId);

    bool hasCache = false;
    state = result.fold((error) => WorkoutState.error(error), (entity) {
      hasCache = true;
      if (entity.exercises.isEmpty) return const WorkoutState.empty();
      return WorkoutState.loaded(
        WorkoutViewModelMapper.toSessionViewModel(entity),
      );
    });

    if (hasCache) {
      await refresh(sessionId);
    }
  }

  Future<void> refresh(String sessionId) async {
    final session = state.mapOrNull(
      loaded: (s) => s.session,
      refreshing: (s) => s.session,
    );
    if (session == null) {
      await load(sessionId);
      return;
    }

    state = WorkoutState.refreshing(session);
    final result = await _fetchSession.execute(sessionId, forceRefresh: true);
    state = result.fold((error) => WorkoutState.error(error), (entity) {
      if (entity.exercises.isEmpty) return const WorkoutState.empty();
      return WorkoutState.loaded(
        WorkoutViewModelMapper.toSessionViewModel(entity),
      );
    });
  }

  Future<void> startWorkout(WorkoutSessionEntity session) async {
    await _logWorkout.execute(session);
  }

  Future<void> completeWorkout(String sessionId) async {
    await _completeWorkout.execute(sessionId);
  }
}
