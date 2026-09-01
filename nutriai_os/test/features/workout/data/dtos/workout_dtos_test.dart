import 'package:flutter_test/flutter_test.dart';
import 'package:nutriai_os/features/workout/data/dtos/workout_session_dto.dart';
import 'package:nutriai_os/features/workout/data/dtos/exercise_dto.dart';
import 'package:nutriai_os/features/workout/data/dtos/exercise_set_dto.dart';
import 'package:nutriai_os/features/workout/data/dtos/workout_dto.dart';
import 'package:nutriai_os/features/workout/data/dtos/workout_goal_dto.dart';
import 'package:nutriai_os/features/workout/data/dtos/workout_summary_dto.dart';
import 'package:nutriai_os/features/workout/data/dtos/personal_record_dto.dart';

void main() {
  group('Workout DTOs Serialization Tests', () {
    test('ExerciseSetDTO toJson and fromJson', () {
      final json = {
        'id': 's1',
        'setNumber': 1,
        'weight': 100.0,
        'reps': 10,
        'rpe': 8.5,
        'isCompleted': true,
      };

      final dto = ExerciseSetDTO.fromJson(json);
      expect(dto.id, 's1');
      expect(dto.setNumber, 1);
      expect(dto.weight, 100.0);
      expect(dto.reps, 10);
      expect(dto.rpe, 8.5);
      expect(dto.isCompleted, true);

      final serialized = dto.toJson();
      expect(serialized, json);
    });

    test('ExerciseDTO toJson and fromJson (Nested)', () {
      final json = {
        'id': 'e1',
        'name': 'Bench Press',
        'muscleGroup': 'Chest',
        'equipment': 'Barbell',
        'movementPattern': 'Push',
        'notes': 'Good form',
        'sets': [
          {
            'id': 's1',
            'setNumber': 1,
            'weight': 100.0,
            'reps': 10,
            'rpe': 8.5,
            'isCompleted': true,
          }
        ],
      };

      final dto = ExerciseDTO.fromJson(json);
      expect(dto.id, 'e1');
      expect(dto.sets.length, 1);
      expect(dto.sets.first.id, 's1');

      final serialized = dto.toJson();
      expect(serialized, json);
    });

    test('WorkoutSessionDTO toJson and fromJson (Nested)', () {
      final json = {
        'id': 'session1',
        'workoutId': 'w1',
        'workoutName': 'Chest Day',
        'date': '2023-10-10T10:00:00.000',
        'duration': 60,
        'caloriesBurned': 300.0,
        'notes': 'Felt great',
        'exercises': [
          {
            'id': 'e1',
            'name': 'Bench Press',
            'muscleGroup': 'Chest',
            'equipment': 'Barbell',
            'movementPattern': 'Push',
            'notes': 'Good form',
            'sets': [
              {
                'id': 's1',
                'setNumber': 1,
                'weight': 100.0,
                'reps': 10,
                'rpe': 8.5,
                'isCompleted': true,
              }
            ],
          }
        ],
      };

      final dto = WorkoutSessionDTO.fromJson(json);
      expect(dto.id, 'session1');
      expect(dto.exercises.length, 1);
      expect(dto.exercises.first.sets.length, 1);

      final serialized = dto.toJson();
      expect(serialized, json);
    });

    test('WorkoutDTO toJson and fromJson', () {
      final json = {
        'id': 'w1',
        'name': 'Chest Day',
        'description': 'A strong chest workout',
        'difficulty': 'Medium',
      };
      final dto = WorkoutDTO.fromJson(json);
      expect(dto.toJson(), json);
    });

    test('WorkoutGoalDTO toJson and fromJson', () {
      final json = {
        'id': 'g1',
        'title': 'Bench Press Max',
        'targetValue': 225.0,
        'currentValue': 200.0,
        'unit': 'lbs',
      };
      final dto = WorkoutGoalDTO.fromJson(json);
      expect(dto.toJson(), json);
    });

    test('WorkoutSummaryDTO toJson and fromJson', () {
      final json = {
        'totalWorkouts': 10,
        'totalDuration': 600,
        'totalVolume': 15000.0,
      };
      final dto = WorkoutSummaryDTO.fromJson(json);
      expect(dto.toJson(), json);
    });

    test('PersonalRecordDTO toJson and fromJson', () {
      final json = {
        'id': 'pr1',
        'exerciseId': 'e1',
        'exerciseName': 'Squat',
        'recordType': '1RM',
        'value': 315.0,
        'unit': 'lbs',
        'achievedDate': '2023-10-10T10:00:00.000',
        'notes': 'Easy',
      };
      final dto = PersonalRecordDTO.fromJson(json);
      expect(dto.toJson(), json);
    });

    test('WorkoutSessionDTO unrolls data envelope safely', () {
      final json = {
        'data': {
          'id': 'session-env-1',
          'workoutId': 'w-env-1',
          'workoutName': 'Arm Day',
          'date': '2026-09-01',
          'duration': 45,
          'caloriesBurned': 250.0,
          'exercises': [],
        },
      };
      final dto = WorkoutSessionDTO.fromJson(json);
      expect(dto.id, 'session-env-1');
      expect(dto.workoutName, 'Arm Day');
    });

    test('WorkoutGoalDTO unrolls data envelope safely', () {
      final json = {
        'data': {
          'id': 'g-env-1',
          'title': 'Weekly Target',
          'targetValue': 5.0,
          'currentValue': 2.0,
          'unit': 'days',
        },
      };
      final dto = WorkoutGoalDTO.fromJson(json);
      expect(dto.id, 'g-env-1');
      expect(dto.title, 'Weekly Target');
      expect(dto.targetValue, 5.0);
    });
  });
}
