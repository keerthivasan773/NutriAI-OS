import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nutriai_os/features/workout/data/datasources/remote_workout_data_source.dart';
import 'package:nutriai_os/features/workout/data/datasources/local_workout_data_source.dart';
import 'package:nutriai_os/features/workout/data/repositories/workout_repository_impl.dart';
import 'package:nutriai_os/features/workout/data/dtos/workout_session_dto.dart';
import 'package:nutriai_os/features/workout/domain/entities/workout_session_entity.dart';
import 'package:nutriai_os/features/workout/domain/entities/workout_entity.dart';
import 'package:nutriai_os/core/shared_kernel/domain/exceptions.dart';
import 'package:flutter/material.dart';

class MockRemoteWorkoutDataSource extends Mock
    implements RemoteWorkoutDataSource {}

class MockLocalWorkoutDataSource extends Mock
    implements LocalWorkoutDataSource {}

class FakeWorkoutSessionDTO extends Fake implements WorkoutSessionDTO {}

void main() {
  setUpAll(() {
    registerFallbackValue(FakeWorkoutSessionDTO());
  });

  late MockRemoteWorkoutDataSource mockRemote;
  late MockLocalWorkoutDataSource mockLocal;
  late WorkoutRepositoryImpl repository;

  setUp(() {
    mockRemote = MockRemoteWorkoutDataSource();
    mockLocal = MockLocalWorkoutDataSource();
    repository = WorkoutRepositoryImpl(mockRemote, mockLocal);
  });

  group('WorkoutRepositoryImpl Tests', () {
    final tDate = DateTime(2023, 10, 10);
    final tSessionDto = WorkoutSessionDTO(
      id: 'session1',
      workoutId: 'w1',
      workoutName: 'Chest Day',
      date: '2023-10-10T10:00:00.000',
      duration: 60,
      caloriesBurned: 300.0,
      exercises: [],
    );

    test('fetchDailyWorkout returns WorkoutEntity on success', () async {
      when(() => mockLocal.fetchDailyWorkout(tDate))
          .thenAnswer((_) async => null);
      when(() => mockRemote.fetchDailyWorkout(tDate))
          .thenAnswer((_) async => tSessionDto);
      when(() => mockLocal.saveDailyWorkout(tDate, tSessionDto))
          .thenAnswer((_) async => {});

      final result = await repository.fetchDailyWorkout(tDate);
      expect(result.isRight(), true);
      result.fold(
        (l) => fail('Should be right'),
        (r) {
          expect(r, isA<WorkoutEntity>());
          expect(r.id, 'w1');
          expect(r.name, 'Chest Day');
        },
      );
    });

    test('fetchDailyWorkout returns Left(AppException) on error', () async {
      when(() => mockLocal.fetchDailyWorkout(tDate))
          .thenAnswer((_) async => null);
      when(() => mockRemote.fetchDailyWorkout(tDate))
          .thenThrow(const ServerException('Network Error'));

      final result = await repository.fetchDailyWorkout(tDate);
      expect(result.isLeft(), true);
      result.fold(
        (l) => expect(l, isA<ServerException>()),
        (r) => fail('Should be left'),
      );
    });

    test('fetchWorkoutHistory returns List<WorkoutSessionEntity>', () async {
      final range = DateTimeRange(
        start: DateTime(2023, 10, 1),
        end: DateTime(2023, 10, 31),
      );
      when(() => mockLocal.fetchWorkoutHistory(range))
          .thenAnswer((_) async => []);
      when(() => mockRemote.fetchWorkoutHistory(range))
          .thenAnswer((_) async => [tSessionDto]);
      when(() => mockLocal.saveWorkoutSession(any()))
          .thenAnswer((_) async => {});

      final result = await repository.fetchWorkoutHistory(range);
      expect(result.isRight(), true);
      result.fold(
        (l) => fail('Should be right'),
        (r) {
          expect(r, isA<List<WorkoutSessionEntity>>());
          expect(r.length, 1);
          expect(r.first.id, 'session1');
        },
      );
    });

    test('fetchWorkoutHistory maps Exception to Left(ServerException)',
        () async {
      final range = DateTimeRange(
        start: DateTime(2023, 10, 1),
        end: DateTime(2023, 10, 31),
      );
      when(() => mockLocal.fetchWorkoutHistory(range))
          .thenAnswer((_) async => []);
      when(() => mockRemote.fetchWorkoutHistory(range))
          .thenThrow(Exception('Failed to load'));

      final result = await repository.fetchWorkoutHistory(range);
      expect(result.isLeft(), true);
      result.fold(
        (l) => expect(l, isA<ServerException>()),
        (r) => fail('Should be left'),
      );
    });
  });
}
