import 'package:flutter/material.dart';
import 'package:nutriai_os/features/workout/data/dtos/workout_session_dto.dart';
import 'package:nutriai_os/features/workout/data/dtos/workout_goal_dto.dart';

abstract class LocalWorkoutDataSource {
  Future<WorkoutSessionDTO?> fetchDailyWorkout(DateTime date);
  Future<List<WorkoutSessionDTO>> fetchWorkoutHistory(DateTimeRange range);
  Future<WorkoutSessionDTO?> fetchWorkoutSession(String sessionId);
  Future<List<WorkoutGoalDTO>> fetchWorkoutGoals();
  Future<void> saveDailyWorkout(DateTime date, WorkoutSessionDTO session);
  Future<void> saveWorkoutSession(WorkoutSessionDTO session);
  Future<void> saveWorkoutGoals(List<WorkoutGoalDTO> goals);
}
