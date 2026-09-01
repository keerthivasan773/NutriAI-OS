import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';

class WorkoutHeader extends StatelessWidget {
  const WorkoutHeader({
    super.key,
    this.userName,
    this.workoutFocus,
  });

  final String? userName;
  final String? workoutFocus;

  @override
  Widget build(BuildContext context) {
    final title = (userName != null && userName!.trim().isNotEmpty)
        ? 'Ready to Lift, ${userName!.trim()}?'
        : 'Ready to Lift?';

    final subtitle = (workoutFocus != null && workoutFocus!.trim().isNotEmpty)
        ? 'Today: ${workoutFocus!.trim()}'
        : "Today's Workout";

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: Theme.of(context)
              .textTheme
              .headlineMedium
              ?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: AppSpacing.xs),
        Text(
          subtitle,
          style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                color: Theme.of(context).colorScheme.primary,
              ),
        ),
      ],
    );
  }
}
