import '../../../../core/network/api_client.dart';
import '../dtos/workout_session_dto.dart';
import '../dtos/workout_goal_dto.dart';
import '../mock/mock_workout_service.dart';
import 'package:flutter/material.dart';

abstract class RemoteWorkoutDataSource {
  Future<WorkoutSessionDTO> fetchDailyWorkout(DateTime date);
  Future<List<WorkoutSessionDTO>> fetchWorkoutHistory(DateTimeRange range);
  Future<WorkoutSessionDTO> fetchWorkoutSession(String sessionId);
  Future<List<WorkoutGoalDTO>> fetchWorkoutGoals();
  Future<void> logWorkout(WorkoutSessionDTO session);
  Future<void> completeWorkout(String sessionId);
}

class RemoteWorkoutDataSourceImpl implements RemoteWorkoutDataSource {
  RemoteWorkoutDataSourceImpl(this._apiClient);
  final ApiClient _apiClient;

  static const _dailyEndpoint = '/workouts/daily';
  static const _historyEndpoint = '/workouts/history';
  static const _goalsEndpoint = '/workouts/goals';
  static const _logEndpoint = '/workouts/log';
  String _sessionEndpoint(String id) => '/workouts/session/$id';
  String _completeEndpoint(String id) => '/workouts/$id/complete';

  @override
  Future<WorkoutSessionDTO> fetchDailyWorkout(DateTime date) async {
    final formattedDate =
        '${date.year.toString().padLeft(4, '0')}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
    final response = await _apiClient.get<Map<String, dynamic>>(
      _dailyEndpoint,
      queryParameters: {'date': formattedDate},
    );
    return WorkoutSessionDTO.fromJson(response.data!);
  }

  @override
  Future<List<WorkoutSessionDTO>> fetchWorkoutHistory(
    DateTimeRange range,
  ) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      _historyEndpoint,
      queryParameters: {
        'start': range.start.toIso8601String(),
        'end': range.end.toIso8601String(),
      },
    );
    // Backend returns { data: [...sessions], meta: {...} }
    final List<dynamic> sessions =
        (response.data!['data'] as List<dynamic>? ?? []);
    return sessions
        .map((e) => WorkoutSessionDTO.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  @override
  Future<WorkoutSessionDTO> fetchWorkoutSession(String sessionId) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      _sessionEndpoint(sessionId),
    );
    return WorkoutSessionDTO.fromJson(response.data!);
  }

  @override
  Future<List<WorkoutGoalDTO>> fetchWorkoutGoals() async {
    final response = await _apiClient.get<List<dynamic>>(_goalsEndpoint);
    return response.data!
        .map((e) => WorkoutGoalDTO.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  @override
  Future<void> logWorkout(WorkoutSessionDTO session) async {
    await _apiClient.post<dynamic>(
      _logEndpoint,
      data: session.toJson(),
    );
  }

  @override
  Future<void> completeWorkout(String sessionId) async {
    await _apiClient.post<dynamic>(
      _completeEndpoint(sessionId),
    );
  }
}

class MockRemoteWorkoutDataSourceImpl implements RemoteWorkoutDataSource {
  MockRemoteWorkoutDataSourceImpl(this._service);
  final MockWorkoutService _service;

  @override
  Future<WorkoutSessionDTO> fetchDailyWorkout(DateTime date) =>
      _service.getDailyWorkout(date);
  @override
  Future<List<WorkoutSessionDTO>> fetchWorkoutHistory(DateTimeRange range) =>
      _service.getWorkoutHistory(range.start, range.end);
  @override
  Future<WorkoutSessionDTO> fetchWorkoutSession(String sessionId) =>
      _service.getDailyWorkout(DateTime.now());
  @override
  Future<List<WorkoutGoalDTO>> fetchWorkoutGoals() =>
      _service.getWorkoutGoals();
  @override
  Future<void> logWorkout(WorkoutSessionDTO session) =>
      _service.logWorkout(session);
  @override
  Future<void> completeWorkout(String sessionId) =>
      _service.completeWorkout(sessionId);
}
