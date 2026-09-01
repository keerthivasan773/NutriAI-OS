import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../constants/workout_dimensions.dart';
import '../constants/workout_strings.dart';
import '../models/workout_session_view_model.dart';
import 'exercise_section.dart';

class ActiveWorkoutCard extends StatelessWidget {
  const ActiveWorkoutCard({super.key, required this.data});
  final WorkoutSessionViewModel data;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(WorkoutDimensions.cardRadius),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                WorkoutStrings.activeWorkout,
                style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      color: Theme.of(context).colorScheme.primary,
                    ),
              ),
              Text(
                '${data.duration.inMinutes} min',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            data.workoutName,
            style: Theme.of(
              context,
            ).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: AppSpacing.md),
          LinearProgressIndicator(value: data.progress),
          const SizedBox(height: AppSpacing.lg),
          ExerciseSection(exercises: data.exercises),
        ],
      ),
    );
  }
}
