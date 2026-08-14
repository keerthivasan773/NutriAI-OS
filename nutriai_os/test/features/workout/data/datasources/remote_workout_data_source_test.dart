import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:dio/dio.dart';
import 'package:nutriai_os/core/network/api_client.dart';
import 'package:nutriai_os/features/workout/data/datasources/remote_workout_data_source.dart';
import 'package:nutriai_os/features/workout/data/dtos/workout_session_dto.dart';
import 'package:flutter/material.dart';

class MockApiClient extends Mock implements ApiClient {}

void main() {
  late MockApiClient mockApiClient;
  late RemoteWorkoutDataSourceImpl dataSource;

  setUp(() {
    mockApiClient = MockApiClient();
    dataSource = RemoteWorkoutDataSourceImpl(mockApiClient);
  });

  group('RemoteWorkoutDataSourceImpl Tests', () {
    final tDate = DateTime(2023, 10, 10);
    final tSessionJson = {
      'id': 'session1',
      'workoutId': 'w1',
      'workoutName': 'Chest Day',
      'date': '2023-10-10T10:00:00.000',
      'duration': 60,
      'caloriesBurned': 300.0,
      'exercises': [],
    };

    test('fetchDailyWorkout returns WorkoutSessionDTO', () async {
      when(
        () => mockApiClient.get<Map<String, dynamic>>(
          '/workouts/daily',
          queryParameters: {'date': tDate.toIso8601String()},
        ),
      ).thenAnswer(
        (_) async => Response(
          requestOptions: RequestOptions(path: '/workouts/daily'),
          data: tSessionJson,
          statusCode: 200,
        ),
      );

      final result = await dataSource.fetchDailyWorkout(tDate);
      expect(result, isA<WorkoutSessionDTO>());
      expect(result.id, 'session1');
    });

    test('fetchWorkoutHistory returns List of WorkoutSessionDTO', () async {
      final range = DateTimeRange(
        start: DateTime(2023, 10, 1),
        end: DateTime(2023, 10, 31),
      );

      // Backend wraps sessions in { data: [...], meta: {...} }
      when(
        () => mockApiClient.get<Map<String, dynamic>>(
          '/workouts/history',
          queryParameters: {
            'start': range.start.toIso8601String(),
            'end': range.end.toIso8601String(),
          },
        ),
      ).thenAnswer(
        (_) async => Response(
          requestOptions: RequestOptions(path: '/workouts/history'),
          data: {
            'data': [tSessionJson],
            'meta': {'limit': 20, 'offset': 0, 'total': 1},
          },
          statusCode: 200,
        ),
      );

      final result = await dataSource.fetchWorkoutHistory(range);
      expect(result, isA<List<WorkoutSessionDTO>>());
      expect(result.length, 1);
      expect(result.first.id, 'session1');
    });

    test('logWorkout calls post with mapped DTO', () async {
      final dto = WorkoutSessionDTO.fromJson(tSessionJson);
      when(
        () => mockApiClient.post<dynamic>(
          '/workouts/log',
          data: dto.toJson(),
        ),
      ).thenAnswer(
        (_) async => Response(
          requestOptions: RequestOptions(path: '/workouts/log'),
          statusCode: 201,
        ),
      );

      await dataSource.logWorkout(dto);
      verify(
        () => mockApiClient.post<dynamic>(
          '/workouts/log',
          data: dto.toJson(),
        ),
      ).called(1);
    });

    test('completeWorkout calls post with sessionId', () async {
      when(
        () => mockApiClient.post<dynamic>(
          '/workouts/session1/complete',
        ),
      ).thenAnswer(
        (_) async => Response(
          requestOptions: RequestOptions(path: '/workouts/session1/complete'),
          statusCode: 200,
        ),
      );

      await dataSource.completeWorkout('session1');
      verify(
        () => mockApiClient.post<dynamic>(
          '/workouts/session1/complete',
        ),
      ).called(1);
    });
  });
}
