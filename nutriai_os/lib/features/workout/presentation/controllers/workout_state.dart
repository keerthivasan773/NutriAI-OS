import 'package:freezed_annotation/freezed_annotation.dart';
import '../../../../core/shared_kernel/domain/exceptions.dart';
import '../models/workout_session_view_model.dart';

part 'workout_state.freezed.dart';

@freezed
class WorkoutState with _$WorkoutState {
  const factory WorkoutState.initial() = _Initial;
  const factory WorkoutState.loading() = _Loading;
  const factory WorkoutState.loaded(WorkoutSessionViewModel session) = _Loaded;
  const factory WorkoutState.refreshing(WorkoutSessionViewModel session) =
      _Refreshing;
  const factory WorkoutState.empty() = _Empty;
  const factory WorkoutState.error(AppException exception) = _Error;
}
