import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';
import 'package:nutriai_os/features/workout/presentation/controllers/workout_controller.dart';
import 'package:nutriai_os/features/workout/presentation/controllers/workout_state.dart';
import 'package:nutriai_os/features/workout/presentation/models/exercise_set_view_model.dart';
import 'package:nutriai_os/features/workout/presentation/models/exercise_view_model.dart';
import 'package:nutriai_os/features/workout/presentation/models/workout_goal_view_model.dart';
import 'package:nutriai_os/features/workout/presentation/models/workout_session_view_model.dart';
import 'package:nutriai_os/features/workout/presentation/screens/workout_screen.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nutriai_os/features/workout/presentation/providers/workout_providers.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/features/workout/application/usecases/fetch_daily_workout_usecase.dart';
import 'package:nutriai_os/features/workout/application/usecases/fetch_workout_goals_usecase.dart';
import 'package:nutriai_os/features/workout/application/usecases/log_workout_usecase.dart';
import 'package:nutriai_os/features/workout/application/usecases/complete_workout_usecase.dart';

class MockFetchDailyWorkoutUseCase extends Mock
    implements FetchDailyWorkoutUseCase {}

class MockFetchWorkoutGoalsUseCase extends Mock
    implements FetchWorkoutGoalsUseCase {}

class MockLogWorkoutUseCase extends Mock implements LogWorkoutUseCase {}

class MockCompleteWorkoutUseCase extends Mock
    implements CompleteWorkoutUseCase {}

class DummyWorkoutController extends WorkoutController {
  DummyWorkoutController(WorkoutState initialState)
      : super(
          fetchDailyWorkout: MockFetchDailyWorkoutUseCase(),
          fetchGoals: MockFetchWorkoutGoalsUseCase(),
          logWorkout: MockLogWorkoutUseCase(),
          completeWorkout: MockCompleteWorkoutUseCase(),
        ) {
    state = initialState;
  }
}

void main() {
  const tSession = WorkoutSessionViewModel(
    workoutName: 'Leg Day Blast',
    duration: Duration(minutes: 65),
    progress: 0.5,
    userName: 'Alex',
    goal: WorkoutGoalViewModel(
      id: 'g1',
      title: 'Weekly Workouts',
      targetValue: 4,
      currentValue: 3,
      unit: 'sessions',
      progress: 0.75,
      label: '75% of Weekly Workouts',
    ),
    exercises: [
      ExerciseViewModel(
        name: 'Squats',
        muscleGroup: 'Legs',
        equipment: 'Barbell',
        sets: [
          ExerciseSetViewModel(
            setNumber: 1,
            weight: 100,
            reps: 10,
            isCompleted: true,
          ),
        ],
      ),
    ],
  );

  Widget createWidgetUnderTest(WorkoutState state) {
    return ProviderScope(
      overrides: [
        workoutControllerProvider.overrideWith(
          (ref) => DummyWorkoutController(state),
        ),
      ],
      child: const MaterialApp(home: WorkoutScreen()),
    );
  }

  group('WorkoutScreen UI Tests', () {
    testWidgets('Renders all dynamic sections when Loaded', (tester) async {
      await tester.pumpWidget(createWidgetUnderTest(const WorkoutState.loaded(tSession)));

      // Dynamic header with user name and workout focus
      expect(find.text('Ready to Lift, Alex?'), findsOneWidget);
      expect(find.text('Today: Leg Day Blast'), findsOneWidget);

      // Active workout card
      expect(find.text('Leg Day Blast'), findsWidgets);
      expect(find.text('65 min'), findsOneWidget);

      // Dynamic goal progress
      expect(find.text('75% of Weekly Workouts'), findsOneWidget);

      // Honest unavailable state for PRs and Summary
      expect(find.text('Personal records unavailable'), findsOneWidget);
      expect(find.text('Workout summary unavailable'), findsOneWidget);
    });

    testWidgets('Renders EmptyState when state is empty', (tester) async {
      await tester.pumpWidget(createWidgetUnderTest(const WorkoutState.empty()));
      expect(find.text('No workout scheduled for today'), findsOneWidget);
    });

    testWidgets('Renders ErrorState when state is error', (tester) async {
      await tester.pumpWidget(
        createWidgetUnderTest(const WorkoutState.error(ServerException('Failed to load'))),
      );
      expect(find.text('Failed to load'), findsOneWidget);
    });

    testWidgets('Responsive Layout builds without overflow on Phone', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 3.0;

      await tester.pumpWidget(createWidgetUnderTest(const WorkoutState.loaded(tSession)));
      await tester.pump(const Duration(milliseconds: 500));
      expect(tester.takeException(), isNull);

      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    testWidgets('Responsive Layout builds without overflow on Tablet', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(2048, 1536);
      tester.view.devicePixelRatio = 2.0;

      await tester.pumpWidget(createWidgetUnderTest(const WorkoutState.loaded(tSession)));
      await tester.pump(const Duration(milliseconds: 500));
      expect(tester.takeException(), isNull);

      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });
  });
}
