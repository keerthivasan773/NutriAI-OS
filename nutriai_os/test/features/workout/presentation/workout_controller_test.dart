import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:fpdart/fpdart.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';
import 'package:nutriai_os/features/workout/application/usecases/complete_workout_usecase.dart';
import 'package:nutriai_os/features/workout/application/usecases/fetch_daily_workout_usecase.dart';
import 'package:nutriai_os/features/workout/application/usecases/fetch_workout_goals_usecase.dart';
import 'package:nutriai_os/features/workout/application/usecases/log_workout_usecase.dart';
import 'package:nutriai_os/features/workout/domain/entities/exercise_entity.dart';
import 'package:nutriai_os/features/workout/domain/entities/exercise_set_entity.dart';
import 'package:nutriai_os/features/workout/domain/entities/workout_goal_entity.dart';
import 'package:nutriai_os/features/workout/domain/entities/workout_session_entity.dart';
import 'package:nutriai_os/features/workout/presentation/controllers/workout_controller.dart';
import 'package:nutriai_os/features/workout/presentation/controllers/workout_state.dart';

class MockFetchDailyWorkoutUseCase extends Mock
    implements FetchDailyWorkoutUseCase {}

class MockFetchWorkoutGoalsUseCase extends Mock
    implements FetchWorkoutGoalsUseCase {}

class MockLogWorkoutUseCase extends Mock implements LogWorkoutUseCase {}

class MockCompleteWorkoutUseCase extends Mock
    implements CompleteWorkoutUseCase {}

void main() {
  late MockFetchDailyWorkoutUseCase mockFetchDailyWorkout;
  late MockFetchWorkoutGoalsUseCase mockFetchGoals;
  late MockLogWorkoutUseCase mockLogWorkout;
  late MockCompleteWorkoutUseCase mockCompleteWorkout;
  late WorkoutController controller;

  final tDate = DateTime(2026, 9, 1);
  final tSessionWithExercises = WorkoutSessionEntity(
    id: 's-123',
    workoutId: 'w-123',
    workoutName: 'Upper Body Focus',
    date: tDate,
    duration: 50,
    caloriesBurned: 320,
    exercises: const [
      ExerciseEntity(
        id: 'e-1',
        name: 'Bench Press',
        muscleGroup: 'Chest',
        equipment: 'Barbell',
        movementPattern: 'Push',
        sets: [
          ExerciseSetEntity(
            id: 'set-1',
            setNumber: 1,
            weight: 80,
            reps: 10,
            isCompleted: true,
          ),
          ExerciseSetEntity(
            id: 'set-2',
            setNumber: 2,
            weight: 85,
            reps: 8,
            isCompleted: false,
          ),
        ],
      ),
    ],
  );

  final tEmptySession = WorkoutSessionEntity(
    id: 's-empty',
    workoutId: 'w-empty',
    workoutName: 'Empty',
    date: tDate,
    duration: 0,
    caloriesBurned: 0,
    exercises: const [],
  );

  const tGoal = WorkoutGoalEntity(
    id: 'g-1',
    title: 'Weekly Workouts',
    targetValue: 4,
    currentValue: 3,
    unit: 'sessions',
  );

  setUp(() {
    mockFetchDailyWorkout = MockFetchDailyWorkoutUseCase();
    mockFetchGoals = MockFetchWorkoutGoalsUseCase();
    mockLogWorkout = MockLogWorkoutUseCase();
    mockCompleteWorkout = MockCompleteWorkoutUseCase();

    controller = WorkoutController(
      fetchDailyWorkout: mockFetchDailyWorkout,
      fetchGoals: mockFetchGoals,
      logWorkout: mockLogWorkout,
      completeWorkout: mockCompleteWorkout,
      userName: 'Keerthi',
    );
  });

  group('WorkoutController Tests', () {
    test('initial state is Initial', () {
      expect(controller.state, equals(const WorkoutState.initial()));
    });

    test('load() emits [Loading, Loaded] when workout session and goals succeed',
        () async {
      when(() => mockFetchDailyWorkout.execute(any(), forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer((_) async => right(tSessionWithExercises));
      when(() => mockFetchGoals.execute(forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer((_) async => right([tGoal]));

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          const WorkoutState.loading(),
          isA<WorkoutState>().having(
            (s) => s.maybeWhen(
              loaded: (session) {
                expect(session.workoutName, 'Upper Body Focus');
                expect(session.userName, 'Keerthi');
                expect(session.goal?.title, 'Weekly Workouts');
                expect(session.goal?.progress, 0.75);
                return true;
              },
              orElse: () => false,
            ),
            'is loaded with goal and user',
            true,
          ),
        ]),
      );

      await controller.load(date: tDate);
      await future;

      verify(() => mockFetchDailyWorkout.execute(tDate)).called(1);
    });

    test('load() emits [Loading, Empty] when 404 is returned from backend',
        () async {
      when(() => mockFetchDailyWorkout.execute(any(), forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer(
        (_) async => left(
          const ServerException(
            'No workout session found for this date',
            code: '404',
          ),
        ),
      );
      when(() => mockFetchGoals.execute(forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer((_) async => right([]));

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          const WorkoutState.loading(),
          const WorkoutState.empty(),
        ]),
      );

      await controller.load(date: tDate);
      await future;
    });

    test('load() emits [Loading, Empty] when session has no exercises', () async {
      when(() => mockFetchDailyWorkout.execute(any(), forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer((_) async => right(tEmptySession));
      when(() => mockFetchGoals.execute(forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer((_) async => right([]));

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          const WorkoutState.loading(),
          const WorkoutState.empty(),
        ]),
      );

      await controller.load(date: tDate);
      await future;
    });

    test('load() emits [Loading, Error] on network failure', () async {
      const netError = NetworkException('Connection failed');
      when(() => mockFetchDailyWorkout.execute(any(), forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer((_) async => left(netError));
      when(() => mockFetchGoals.execute(forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer((_) async => right([]));

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          const WorkoutState.loading(),
          const WorkoutState.error(netError),
        ]),
      );

      await controller.load(date: tDate);
      await future;
    });

    test('load() emits [Loading, Error] on 401 Unauthorized', () async {
      const authError = ServerException('Unauthorized', code: '401');
      when(() => mockFetchDailyWorkout.execute(any(), forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer((_) async => left(authError));
      when(() => mockFetchGoals.execute(forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer((_) async => right([]));

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          const WorkoutState.loading(),
          const WorkoutState.error(authError),
        ]),
      );

      await controller.load(date: tDate);
      await future;
    });

    test('refresh() emits [Refreshing, Loaded] when previously loaded', () async {
      when(() => mockFetchDailyWorkout.execute(any(), forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer((_) async => right(tSessionWithExercises));
      when(() => mockFetchGoals.execute(forceRefresh: any(named: 'forceRefresh')))
          .thenAnswer((_) async => right([tGoal]));

      await controller.load(date: tDate);

      final future = expectLater(
        controller.stream,
        emitsInOrder([
          isA<WorkoutState>().having(
            (s) => s.maybeWhen(refreshing: (_) => true, orElse: () => false),
            'is refreshing',
            true,
          ),
          isA<WorkoutState>().having(
            (s) => s.maybeWhen(loaded: (_) => true, orElse: () => false),
            'is loaded',
            true,
          ),
        ]),
      );

      await controller.refresh(date: tDate);
      await future;
    });
  });
}
