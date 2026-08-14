import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import 'nutrient_card.dart';

class MicronutrientSummary extends StatelessWidget {
  const MicronutrientSummary({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Micronutrients',
          style: Theme.of(
            context,
          ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: AppSpacing.md),
        const Wrap(
          spacing: AppSpacing.md,
          runSpacing: AppSpacing.md,
          children: [
            NutrientCard(name: 'Sugar', value: '15g'),
            NutrientCard(name: 'Sodium', value: '1200mg'),
            NutrientCard(name: 'Iron', value: '8mg'),
            NutrientCard(name: 'Vitamin D', value: '10mcg'),
          ],
        ),
      ],
    );
  }
}
