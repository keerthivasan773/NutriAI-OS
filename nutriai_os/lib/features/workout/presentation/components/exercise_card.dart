import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../constants/workout_dimensions.dart';
import '../models/exercise_view_model.dart';
import 'exercise_set_row.dart';

class ExerciseCard extends StatelessWidget {
  const ExerciseCard({super.key, required this.data});
  final ExerciseViewModel data;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: AppSpacing.md),
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        border: Border.all(color: Theme.of(context).colorScheme.outlineVariant),
        borderRadius: BorderRadius.circular(WorkoutDimensions.cardRadius),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                data.name,
                style: Theme.of(
                  context,
                ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
              ),
              Icon(
                Icons.expand_more,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(' • ', style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: AppSpacing.md),
          ...data.sets.map((s) => ExerciseSetRow(data: s)),
        ],
      ),
    );
  }
}
