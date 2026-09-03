import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../../domain/entities/food_entity.dart';
import '../../domain/entities/meal_entity.dart';
import '../constants/nutrition_icons.dart';
import '../constants/nutrition_strings.dart';
import '../providers/nutrition_providers.dart';

class NutritionQuickActions extends ConsumerWidget {
  const NutritionQuickActions({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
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
              onPressed: () => _showQuickMealDialog(context, ref),
            ),
            _buildAction(
              context,
              NutritionIcons.logWater,
              NutritionStrings.logWater,
              true,
              onPressed: () {
                ref.read(nutritionControllerProvider.notifier).logWater();
              },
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
    bool enabled, {
    VoidCallback? onPressed,
  }) {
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
            onPressed: enabled ? onPressed : null,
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

  void _showQuickMealDialog(BuildContext context, WidgetRef ref) {
    String selectedMealType = 'BREAKFAST';
    final nameController = TextEditingController(text: 'Quick Healthy Meal');
    final calController = TextEditingController(text: '350');
    final proController = TextEditingController(text: '25');
    final carbController = TextEditingController(text: '40');
    final fatController = TextEditingController(text: '10');

    showDialog<void>(
      context: context,
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setState) {
            return AlertDialog(
              title: const Text('Log Quick Meal'),
              content: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    DropdownButtonFormField<String>(
                      initialValue: selectedMealType,
                      decoration: const InputDecoration(labelText: 'Meal Type'),
                      items: const [
                        DropdownMenuItem(
                          value: 'BREAKFAST',
                          child: Text('Breakfast'),
                        ),
                        DropdownMenuItem(
                          value: 'LUNCH',
                          child: Text('Lunch'),
                        ),
                        DropdownMenuItem(
                          value: 'DINNER',
                          child: Text('Dinner'),
                        ),
                        DropdownMenuItem(
                          value: 'SNACK',
                          child: Text('Snack'),
                        ),
                      ],
                      onChanged: (val) {
                        if (val != null) {
                          setState(() => selectedMealType = val);
                        }
                      },
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    TextField(
                      controller: nameController,
                      decoration: const InputDecoration(labelText: 'Food Name'),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    TextField(
                      controller: calController,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Calories (kcal)'),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: proController,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'Protein (g)'),
                          ),
                        ),
                        const SizedBox(width: AppSpacing.xs),
                        Expanded(
                          child: TextField(
                            controller: carbController,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'Carbs (g)'),
                          ),
                        ),
                        const SizedBox(width: AppSpacing.xs),
                        Expanded(
                          child: TextField(
                            controller: fatController,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'Fat (g)'),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: const Text('Cancel'),
                ),
                FilledButton(
                  onPressed: () {
                    final food = FoodEntity(
                      id: 'food_${DateTime.now().millisecondsSinceEpoch}',
                      name: nameController.text.trim().isEmpty
                          ? 'Quick Meal'
                          : nameController.text.trim(),
                      calories: double.tryParse(calController.text) ?? 0.0,
                      protein: double.tryParse(proController.text) ?? 0.0,
                      carbohydrates: double.tryParse(carbController.text) ?? 0.0,
                      fat: double.tryParse(fatController.text) ?? 0.0,
                      servingSize: 1.0,
                      servingUnit: 'serving',
                    );

                    final meal = MealEntity(
                      id: 'meal_${DateTime.now().millisecondsSinceEpoch}',
                      mealType: selectedMealType,
                      foods: [food],
                      timestamp: DateTime.now(),
                    );

                    ref.read(nutritionControllerProvider.notifier).logMeal(meal);
                    Navigator.of(context).pop();
                  },
                  child: const Text('Log Meal'),
                ),
              ],
            );
          },
        );
      },
    );
  }
}
