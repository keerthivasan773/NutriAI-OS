import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../constants/dashboard_strings.dart';
import '../constants/dashboard_icons.dart';

class QuickActionsSection extends StatelessWidget {
  const QuickActionsSection({super.key});

  Widget _buildAction(
    BuildContext context,
    String label,
    IconData icon, {
    bool enabled = true,
  }) {
    return Semantics(
      button: true,
      enabled: enabled,
      child: InkWell(
        onTap: enabled ? () {} : null,
        borderRadius: BorderRadius.circular(8),
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.sm),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircleAvatar(
                radius: 24,
                backgroundColor: enabled
                    ? Theme.of(context).colorScheme.primaryContainer
                    : Theme.of(context).colorScheme.surfaceContainerHighest,
                child: Icon(
                  icon,
                  color: enabled
                      ? Theme.of(context).colorScheme.onPrimaryContainer
                      : Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: AppSpacing.sm),
              Text(
                label,
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: enabled
                          ? Theme.of(context).colorScheme.onSurface
                          : Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Wrap(
      alignment: WrapAlignment.spaceAround,
      crossAxisAlignment: WrapCrossAlignment.start,
      spacing: AppSpacing.md,
      children: [
        _buildAction(context, DashboardStrings.logMeal, DashboardIcons.logMeal),
        _buildAction(
          context,
          DashboardStrings.logWater,
          DashboardIcons.logWater,
        ),
        _buildAction(
          context,
          DashboardStrings.startWorkout,
          DashboardIcons.startWorkout,
        ),
        _buildAction(
          context,
          DashboardStrings.scanFood,
          DashboardIcons.scanFood,
          enabled: false,
        ),
      ],
    );
  }
}
