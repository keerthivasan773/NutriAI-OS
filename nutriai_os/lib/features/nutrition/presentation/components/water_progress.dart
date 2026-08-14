import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_radius.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../models/water_view_model.dart';

class WaterProgress extends StatelessWidget {
  const WaterProgress({super.key, required this.water});
  final WaterViewModel water;

  @override
  Widget build(BuildContext context) {
    final progress = water.goalLiters > 0
        ? (water.consumedLiters / water.goalLiters).clamp(0.0, 1.0)
        : 0.0;
    return Semantics(
      label: 'Water: ${water.consumedLiters} Liters out of ${water.goalLiters}',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '${water.consumedLiters}L / ${water.goalLiters}L',
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  color: Theme.of(context).colorScheme.onSecondaryContainer,
                ),
          ),
          const SizedBox(height: AppSpacing.sm),
          LinearProgressIndicator(
            value: progress,
            color: Theme.of(context).colorScheme.primary,
            backgroundColor: Theme.of(context).colorScheme.surface,
            borderRadius: BorderRadius.circular(AppRadius.sm),
            minHeight: 12,
          ),
        ],
      ),
    );
  }
}
