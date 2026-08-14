import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../constants/nutrition_icons.dart';
import '../constants/nutrition_strings.dart';

class NutritionQuickActions extends StatelessWidget {
  const NutritionQuickActions({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Wrap(
          alignment: WrapAlignment.spaceEvenly,
          spacing: AppSpacing.sm,
          runSpacing: AppSpacing.sm,
          children: [
            _buildAction(
              context,
              NutritionIcons.addMeal,
              NutritionStrings.logMeal,
              true,
            ),
            _buildAction(
              context,
              NutritionIcons.logWater,
              NutritionStrings.logWater,
              true,
            ),
            _buildAction(
              context,
              NutritionIcons.searchFood,
              NutritionStrings.searchFood,
              false,
            ),
            _buildAction(
              context,
              NutritionIcons.barcode,
              NutritionStrings.scanBarcode,
              false,
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildAction(
    BuildContext context,
    IconData icon,
    String label,
    bool enabled,
  ) {
    final color = enabled
        ? Theme.of(context).colorScheme.primary
        : Theme.of(context).colorScheme.outline.withValues(alpha: 0.5);
    return Semantics(
      button: true,
      enabled: enabled,
      label: label,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton.filledTonal(
            onPressed: enabled ? () {} : null,
            icon: Icon(icon),
            style: IconButton.styleFrom(
              padding: const EdgeInsets.all(AppSpacing.md),
              foregroundColor: color,
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            label,
            style: Theme.of(
              context,
            ).textTheme.labelSmall?.copyWith(color: color),
          ),
        ],
      ),
    );
  }
}
