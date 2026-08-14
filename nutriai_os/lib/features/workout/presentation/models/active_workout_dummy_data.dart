import 'workout_session_view_model.dart';
import 'exercise_view_model.dart';
import 'exercise_set_view_model.dart';

class ActiveWorkoutDummyData {
  static const session = WorkoutSessionViewModel(
    workoutName: 'Push Day',
    duration: Duration(minutes: 45),
    progress: 0.5,
    exercises: [
      ExerciseViewModel(
        name: 'Bench Press',
        muscleGroup: 'Chest',
        equipment: 'Barbell',
        sets: [
          ExerciseSetViewModel(
            setNumber: 1,
            weight: 60,
            reps: 10,
            isCompleted: true,
          ),
          ExerciseSetViewModel(
            setNumber: 2,
            weight: 80,
            reps: 8,
            isCompleted: true,
          ),
          ExerciseSetViewModel(
            setNumber: 3,
            weight: 85,
            reps: 6,
            isCompleted: false,
          ),
        ],
      ),
      ExerciseViewModel(
        name: 'Overhead Press',
        muscleGroup: 'Shoulders',
        equipment: 'Barbell',
        sets: [
          ExerciseSetViewModel(
            setNumber: 1,
            weight: 40,
            reps: 10,
            isCompleted: false,
          ),
          ExerciseSetViewModel(
            setNumber: 2,
            weight: 45,
            reps: 8,
            isCompleted: false,
          ),
        ],
      ),
    ],
  );
}
