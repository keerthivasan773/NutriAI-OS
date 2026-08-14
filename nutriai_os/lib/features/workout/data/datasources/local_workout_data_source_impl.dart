import 'package:drift/drift.dart';
import 'package:nutriai_os/core/local_storage/database.dart';
import 'package:nutriai_os/features/workout/data/datasources/local_workout_data_source.dart';
import 'package:nutriai_os/features/workout/data/dtos/workout_session_dto.dart';
import 'package:nutriai_os/features/workout/data/dtos/exercise_dto.dart';
import 'package:nutriai_os/features/workout/data/dtos/exercise_set_dto.dart';
import 'package:nutriai_os/features/workout/data/dtos/workout_goal_dto.dart';
import 'package:flutter/material.dart' hide Table;

class LocalWorkoutDataSourceImpl implements LocalWorkoutDataSource {
  const LocalWorkoutDataSourceImpl(this.db);
  final AppDatabase db;

  @override
  Future<WorkoutSessionDTO?> fetchDailyWorkout(DateTime date) async {
    final startOfDay = DateTime(date.year, date.month, date.day);
    final endOfDay = DateTime(date.year, date.month, date.day, 23, 59, 59);

    final row = await (db.select(db.workoutSessionsTable)
          ..where((t) => t.date.isBetweenValues(startOfDay, endOfDay))
          ..orderBy([
            (t) => OrderingTerm(expression: t.date, mode: OrderingMode.desc),
          ])
          ..limit(1))
        .getSingleOrNull();

    if (row == null) return null;

    return _hydrateWorkoutSession(row);
  }

  @override
  Future<void> saveDailyWorkout(
    DateTime date,
    WorkoutSessionDTO session,
  ) async {
    await saveWorkoutSession(session);
  }

  @override
  Future<List<WorkoutSessionDTO>> fetchWorkoutHistory(
    DateTimeRange range,
  ) async {
    final rows = await (db.select(db.workoutSessionsTable)
          ..where((t) => t.date.isBetweenValues(range.start, range.end))
          ..orderBy([
            (t) => OrderingTerm(expression: t.date, mode: OrderingMode.desc),
          ]))
        .get();

    final result = <WorkoutSessionDTO>[];
    for (final row in rows) {
      result.add(await _hydrateWorkoutSession(row));
    }
    return result;
  }

  @override
  Future<WorkoutSessionDTO?> fetchWorkoutSession(String sessionId) async {
    final row = await (db.select(db.workoutSessionsTable)
          ..where((t) => t.id.equals(sessionId)))
        .getSingleOrNull();

    if (row == null) return null;

    return _hydrateWorkoutSession(row);
  }

  Future<WorkoutSessionDTO> _hydrateWorkoutSession(
    WorkoutSessionRow row,
  ) async {
    final exRows = await (db.select(db.exercisesTable)
          ..where((t) => t.sessionId.equals(row.id)))
        .get();

    final exercises = <ExerciseDTO>[];
    for (final ex in exRows) {
      final setRows = await (db.select(db.exerciseSetsTable)
            ..where((t) => t.exerciseId.equals(ex.id)))
          .get();

      final sets = setRows
          .map(
            (s) => ExerciseSetDTO(
              id: s.id,
              setNumber: s.setNumber,
              weight: s.weight,
              reps: s.reps,
              rpe: s.rpe,
              isCompleted: s.isCompleted,
            ),
          )
          .toList();

      exercises.add(
        ExerciseDTO(
          id: ex.id,
          name: ex.name,
          muscleGroup: ex.muscleGroup,
          equipment: ex.equipment,
          movementPattern: ex.movementPattern,
          notes: ex.notes,
          sets: sets,
        ),
      );
    }

    return WorkoutSessionDTO(
      id: row.id,
      workoutId: row.workoutId,
      workoutName: row.workoutName,
      date: row.date.toIso8601String(),
      duration: row.duration,
      caloriesBurned: row.caloriesBurned,
      notes: row.notes,
      exercises: exercises,
    );
  }

  @override
  Future<List<WorkoutGoalDTO>> fetchWorkoutGoals() async {
    final rows = await db.select(db.workoutGoalsTable).get();
    return rows
        .map(
          (g) => WorkoutGoalDTO(
            id: g.id,
            title: g.title,
            targetValue: g.targetValue,
            currentValue: g.currentValue,
            unit: g.unit,
          ),
        )
        .toList();
  }

  @override
  Future<void> saveWorkoutSession(WorkoutSessionDTO session) async {
    await db.transaction(() async {
      await db.into(db.workoutSessionsTable).insertOnConflictUpdate(
            WorkoutSessionsTableCompanion(
              id: Value(session.id),
              workoutId: Value(session.workoutId),
              workoutName: Value(session.workoutName),
              date: Value(DateTime.parse(session.date)),
              duration: Value(session.duration),
              caloriesBurned: Value(session.caloriesBurned),
              notes: Value(session.notes),
              cachedAt: Value(DateTime.now()),
            ),
          );

      // Clean existing exercises
      await (db.delete(db.exercisesTable)
            ..where((t) => t.sessionId.equals(session.id)))
          .go();

      for (final ex in session.exercises) {
        await db.into(db.exercisesTable).insertOnConflictUpdate(
              ExercisesTableCompanion(
                id: Value(ex.id),
                sessionId: Value(session.id),
                name: Value(ex.name),
                muscleGroup: Value(ex.muscleGroup),
                equipment: Value(ex.equipment),
                movementPattern: Value(ex.movementPattern),
                notes: Value(ex.notes),
              ),
            );

        for (final set in ex.sets) {
          await db.into(db.exerciseSetsTable).insertOnConflictUpdate(
                ExerciseSetsTableCompanion(
                  id: Value(set.id),
                  exerciseId: Value(ex.id),
                  setNumber: Value(set.setNumber),
                  weight: Value(set.weight),
                  reps: Value(set.reps),
                  rpe: Value(set.rpe),
                  isCompleted: Value(set.isCompleted),
                ),
              );
        }
      }
    });
  }

  @override
  Future<void> saveWorkoutGoals(List<WorkoutGoalDTO> goals) async {
    await db.transaction(() async {
      // For simplicity, overwrite all goals in cache
      await db.delete(db.workoutGoalsTable).go();
      for (final g in goals) {
        await db.into(db.workoutGoalsTable).insertOnConflictUpdate(
              WorkoutGoalsTableCompanion(
                id: Value(g.id),
                title: Value(g.title),
                targetValue: Value(g.targetValue),
                currentValue: Value(g.currentValue),
                unit: Value(g.unit),
                cachedAt: Value(DateTime.now()),
              ),
            );
      }
    });
  }
}
