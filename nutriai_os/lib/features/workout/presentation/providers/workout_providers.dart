import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/network_providers.dart';
import '../../../../core/network/network_config.dart';
import '../../../../core/local_storage/database_provider.dart';
import '../../../auth/presentation/providers/auth_providers.dart';
import '../../data/datasources/local_workout_data_source.dart';
import '../../data/datasources/local_workout_data_source_impl.dart';
import '../../data/mock/mock_workout_service.dart';
import '../../data/datasources/remote_workout_data_source.dart';
import '../../data/repositories/workout_repository_impl.dart';
import '../../domain/repositories/workout_repository.dart';
import '../../application/usecases/fetch_daily_workout_usecase.dart';
import '../../application/usecases/fetch_workout_goals_usecase.dart';
import '../../application/usecases/fetch_workout_session_usecase.dart';
import '../../application/usecases/log_workout_usecase.dart';
import '../../application/usecases/complete_workout_usecase.dart';
import '../controllers/workout_controller.dart';
import '../controllers/workout_state.dart';

final mockWorkoutServiceProvider = Provider((ref) => MockWorkoutService());

final remoteWorkoutDataSourceProvider = Provider<RemoteWorkoutDataSource>((
  ref,
) {
  if (NetworkConfig.isMock) {
    return MockRemoteWorkoutDataSourceImpl(
      ref.watch(mockWorkoutServiceProvider),
    );
  }
  return RemoteWorkoutDataSourceImpl(ref.watch(apiClientProvider));
});

final localWorkoutDataSourceProvider = Provider<LocalWorkoutDataSource>((ref) {
  return LocalWorkoutDataSourceImpl(ref.watch(appDatabaseProvider));
});

final workoutRepositoryProvider = Provider<WorkoutRepository>((ref) {
  return WorkoutRepositoryImpl(
    ref.watch(remoteWorkoutDataSourceProvider),
    ref.watch(localWorkoutDataSourceProvider),
  );
});

final fetchDailyWorkoutUseCaseProvider = Provider(
  (ref) => FetchDailyWorkoutUseCase(ref.watch(workoutRepositoryProvider)),
);
final fetchWorkoutGoalsUseCaseProvider = Provider(
  (ref) => FetchWorkoutGoalsUseCase(ref.watch(workoutRepositoryProvider)),
);
final fetchWorkoutSessionUseCaseProvider = Provider(
  (ref) => FetchWorkoutSessionUseCase(ref.watch(workoutRepositoryProvider)),
);
final logWorkoutUseCaseProvider = Provider(
  (ref) => LogWorkoutUseCase(ref.watch(workoutRepositoryProvider)),
);
final completeWorkoutUseCaseProvider = Provider(
  (ref) => CompleteWorkoutUseCase(ref.watch(workoutRepositoryProvider)),
);

final workoutControllerProvider =
    StateNotifierProvider<WorkoutController, WorkoutState>((ref) {
  String? userName;
  final authState = ref.watch(authControllerProvider);
  authState.maybeWhen(
    authenticated: (auth) => userName = auth.user?.displayName,
    orElse: () => null,
  );

  return WorkoutController(
    fetchDailyWorkout: ref.watch(fetchDailyWorkoutUseCaseProvider),
    fetchGoals: ref.watch(fetchWorkoutGoalsUseCaseProvider),
    logWorkout: ref.watch(logWorkoutUseCaseProvider),
    completeWorkout: ref.watch(completeWorkoutUseCaseProvider),
    userName: userName,
  )..load();
});
