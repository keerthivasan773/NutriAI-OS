import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../models/nutrition_summary_view_model.dart';
import '../models/nutrition_goal_view_model.dart';

class DailyNutritionSummary extends StatelessWidget {
  const DailyNutritionSummary({
    super.key,
    required this.summary,
    required this.goals,
  });
  final NutritionSummaryViewModel summary;
  final NutritionGoalViewModel goals;

  @override
  Widget build(BuildContext context) {
    final progress = (summary.caloriesConsumed / goals.calories).clamp(
      0.0,
      1.0,
    );

    return Semantics(
      label:
          'Daily Calories: ${summary.caloriesConsumed.toInt()} consumed out of ${goals.calories.toInt()}',
      child: Container(
        padding: const EdgeInsets.all(AppSpacing.xl),
        child: Center(
          child: Stack(
            alignment: Alignment.center,
            children: [
              SizedBox(
                width: 200,
                height: 200,
                child: CircularProgressIndicator(
                  value: progress,
                  strokeWidth: 12,
                  backgroundColor: Theme.of(
                    context,
                  ).colorScheme.surfaceContainerHighest,
                  color: Theme.of(context).colorScheme.primary,
                ),
              ),
              Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    '${summary.caloriesConsumed.toInt()}',
                    style: Theme.of(context).textTheme.displayMedium?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: Theme.of(context).colorScheme.onSurface,
                        ),
                  ),
                  Text(
                    '/ ${goals.calories.toInt()} kcal',
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
