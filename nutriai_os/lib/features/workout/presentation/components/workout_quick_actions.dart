import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../constants/workout_dimensions.dart';
import '../constants/workout_icons.dart';

class WorkoutQuickActions extends StatelessWidget {
  const WorkoutQuickActions({super.key});

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: AppSpacing.md,
      runSpacing: AppSpacing.md,
      children: [
        _action(context, 'Start', WorkoutIcons.start, true),
        _action(context, 'Resume', WorkoutIcons.dumbbell, true),
        _action(context, 'Log PR', WorkoutIcons.pr, true),
        _action(context, 'History', WorkoutIcons.history, true),
        _action(context, 'AI Coach', Icons.smart_toy, false),
      ],
    );
  }

  Widget _action(
    BuildContext context,
    String label,
    IconData icon,
    bool enabled,
  ) {
    return Opacity(
      opacity: enabled ? 1.0 : 0.5,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            padding: const EdgeInsets.all(AppSpacing.md),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.primaryContainer,
              borderRadius: BorderRadius.circular(WorkoutDimensions.cardRadius),
            ),
            child: Icon(
              icon,
              color: Theme.of(context).colorScheme.onPrimaryContainer,
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(label, style: Theme.of(context).textTheme.labelSmall),
        ],
      ),
    );
  }
}
