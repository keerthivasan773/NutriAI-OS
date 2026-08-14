import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../models/meal_view_model.dart';
import 'meal_section.dart';

class MealTimeline extends StatelessWidget {
  const MealTimeline({super.key, required this.meals});
  final List<MealViewModel> meals;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Meal Timeline',
          style: Theme.of(
            context,
          ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: AppSpacing.md),
        ...meals.map(
          (meal) => Padding(
            padding: const EdgeInsets.only(bottom: AppSpacing.md),
            child: MealSection(meal: meal),
          ),
        ),
      ],
    );
  }
}
