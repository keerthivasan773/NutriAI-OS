import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../../../../core/design_system/tokens/app_radius.dart';
import '../models/water_view_model.dart';
import '../providers/nutrition_providers.dart';
import 'water_progress.dart';
import 'water_glass_button.dart';
import 'water_history.dart';

class WaterTracker extends ConsumerWidget {
  const WaterTracker({super.key, required this.water});
  final WaterViewModel water;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.secondaryContainer,
        borderRadius: BorderRadius.circular(AppRadius.lg),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Water Tracker',
            style: Theme.of(context).textTheme.titleLarge?.copyWith(
                  color: Theme.of(context).colorScheme.onSecondaryContainer,
                  fontWeight: FontWeight.bold,
                ),
          ),
          const SizedBox(height: AppSpacing.md),
          WaterProgress(water: water),
          const SizedBox(height: AppSpacing.md),
          Row(
            children: [
              WaterGlassButton(
                onTap: () {
                  ref.read(nutritionControllerProvider.notifier).logWater();
                },
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: WaterHistory(recentLogText: water.recentLogText),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
