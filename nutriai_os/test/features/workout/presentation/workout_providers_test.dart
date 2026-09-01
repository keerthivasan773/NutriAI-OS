import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nutriai_os/features/workout/application/usecases/fetch_daily_workout_usecase.dart';
import 'package:nutriai_os/features/workout/application/usecases/fetch_workout_goals_usecase.dart';
import 'package:nutriai_os/features/workout/presentation/providers/workout_providers.dart';
import 'package:nutriai_os/features/workout/data/datasources/remote_workout_data_source.dart';

void main() {
  test('Workout providers are registered and resolvable', () {
    final container = ProviderContainer(
      overrides: [
        remoteWorkoutDataSourceProvider.overrideWith(
          (ref) => MockRemoteWorkoutDataSourceImpl(
            ref.watch(mockWorkoutServiceProvider),
          ),
        ),
      ],
    );
    addTearDown(container.dispose);

    expect(
      container.read(fetchDailyWorkoutUseCaseProvider),
      isA<FetchDailyWorkoutUseCase>(),
    );
    expect(
      container.read(fetchWorkoutGoalsUseCaseProvider),
      isA<FetchWorkoutGoalsUseCase>(),
    );
  });
}
