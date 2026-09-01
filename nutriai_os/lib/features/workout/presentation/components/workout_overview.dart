import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../constants/workout_dimensions.dart';
import '../models/workout_session_view_model.dart';
import '../models/workout_goal_view_model.dart';

class WorkoutOverview extends StatelessWidget {
  const WorkoutOverview({
    super.key,
    this.session,
    this.goal,
  });

  final WorkoutSessionViewModel? session;
  final WorkoutGoalViewModel? goal;

  @override
  Widget build(BuildContext context) {
    // 1. Workouts stat: from active goal if valid, otherwise '-'
    final String workoutsValue;
    if (goal != null && goal!.targetValue > 0) {
      workoutsValue =
          '${goal!.currentValue.toInt()}/${goal!.targetValue.toInt()}';
    } else {
      workoutsValue = '-';
    }

    // 2. Volume stat: sum of (weight * reps) for completed sets
    final String volumeValue;
    if (session != null && session!.exercises.isNotEmpty) {
      double totalVolume = 0.0;
      for (final ex in session!.exercises) {
        for (final set in ex.sets) {
          if (set.isCompleted) {
            totalVolume += (set.weight * set.reps);
          }
        }
      }
      if (totalVolume > 0) {
        volumeValue = totalVolume >= 1000
            ? '${(totalVolume / 1000).toStringAsFixed(1)}k'
            : '${totalVolume.toInt()}';
      } else {
        volumeValue = '-';
      }
    } else {
      volumeValue = '-';
    }

    // 3. Active stat: duration in minutes
    final String activeValue;
    if (session != null && session!.duration.inMinutes > 0) {
      final minutes = session!.duration.inMinutes;
      if (minutes >= 60) {
        activeValue = '${minutes ~/ 60}h ${minutes % 60}m';
      } else {
        activeValue = '${minutes}m';
      }
    } else {
      activeValue = '-';
    }

    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(WorkoutDimensions.cardRadius),
      ),
      child: Row(
        children: [
          Expanded(child: _stat(context, 'Workouts', workoutsValue)),
          Expanded(child: _stat(context, 'Volume', volumeValue)),
          Expanded(child: _stat(context, 'Active', activeValue)),
        ],
      ),
    );
  }

  Widget _stat(BuildContext context, String label, String value) {
    return Column(
      children: [
        Text(
          value,
          style: Theme.of(
            context,
          ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
        ),
        Text(label, style: Theme.of(context).textTheme.bodySmall),
      ],
    );
  }
}
