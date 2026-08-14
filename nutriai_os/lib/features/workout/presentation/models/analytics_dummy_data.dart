import 'workout_trend_view_model.dart';
import 'muscle_distribution_view_model.dart';
import 'personal_record_progress_view_model.dart';
import 'consistency_view_model.dart';
import 'recovery_view_model.dart';
import 'streak_view_model.dart';
import 'goal_completion_view_model.dart';
import 'workout_insight_view_model.dart';

class AnalyticsDummyData {
  static final trend = WorkoutTrendViewModel([
    5000,
    6200,
    4800,
    7500,
    8100,
    5000,
    9000,
  ]);

  static final muscles = [
    MuscleDistributionViewModel('Chest', 30),
    MuscleDistributionViewModel('Back', 25),
    MuscleDistributionViewModel('Legs', 20),
    MuscleDistributionViewModel('Shoulders', 15),
    MuscleDistributionViewModel('Arms', 10),
  ];

  static final prProgress = PersonalRecordProgressViewModel('Bench Press', [
    80,
    85,
    85,
    90,
    95,
    100,
  ]);

  static final consistency = ConsistencyViewModel(85, 'Excellent');
  static final recovery = RecoveryViewModel('Ready to train', 90);
  static final streak = StreakViewModel(12, 15);

  static final goals = [
    GoalCompletionViewModel('Weekly Volume 50k', 0.6),
    GoalCompletionViewModel('Workout 4 times', 0.75),
  ];

  static final insights = [
    WorkoutInsightViewModel('Great volume on Push days this week!', true),
    WorkoutInsightViewModel('Leg volume is 20% lower than usual.', false),
  ];
}
