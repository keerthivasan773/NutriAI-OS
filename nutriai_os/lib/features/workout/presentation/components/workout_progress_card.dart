import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../constants/workout_dimensions.dart';
import '../constants/workout_strings.dart';
import '../models/workout_goal_view_model.dart';

class WorkoutProgressCard extends StatelessWidget {
  const WorkoutProgressCard({
    super.key,
    this.goal,
  });

  final WorkoutGoalViewModel? goal;

  @override
  Widget build(BuildContext context) {
    final double safeProgress = goal?.progress ?? 0.0;
    final String label = goal?.label ?? 'No active workout goals';

    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(WorkoutDimensions.cardRadius),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            WorkoutStrings.progress,
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: AppSpacing.md),
          LinearProgressIndicator(value: safeProgress),
          const SizedBox(height: AppSpacing.sm),
          Text(
            label,
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
      ),
    );
  }
}
