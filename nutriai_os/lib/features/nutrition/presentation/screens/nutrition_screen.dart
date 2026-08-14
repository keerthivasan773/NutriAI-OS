import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../../../../core/design_system/tokens/app_breakpoints.dart';
import '../providers/nutrition_providers.dart';
import '../models/daily_nutrition_view_model.dart';
import '../components/daily_nutrition_summary.dart';
import '../components/macro_progress_card.dart';
import '../components/meal_timeline.dart';
import '../components/water_tracker.dart';
import '../components/micronutrient_summary.dart';
import '../components/nutrition_quick_actions.dart';
import '../components/nutrition_skeleton.dart';
import '../components/nutrition_empty_state.dart';
import '../components/nutrition_error_state.dart';

class NutritionScreen extends ConsumerWidget {
  const NutritionScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(nutritionControllerProvider);

    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      body: SafeArea(
        child: state.when(
          initial: () => const NutritionSkeleton(),
          loading: () => const NutritionSkeleton(),
          loaded: (data) => _buildScrollableContent(context, ref, data),
          refreshing: (data) => _buildScrollableContent(context, ref, data),
          empty: () => const NutritionEmptyState(),
          error: (exception) => NutritionErrorState(
            onRetry: () => ref
                .read(nutritionControllerProvider.notifier)
                .load(DateTime.now()),
          ),
        ),
      ),
    );
  }

  Widget _buildScrollableContent(
    BuildContext context,
    WidgetRef ref,
    DailyNutritionViewModel data,
  ) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isTablet = constraints.maxWidth >= AppBreakpoints.tablet;
        final isDesktop = constraints.maxWidth >= AppBreakpoints.desktop;
        final double contentWidth =
            isDesktop ? AppBreakpoints.desktop : constraints.maxWidth;

        Widget content = isTablet
            ? _buildTabletLayout(context, data)
            : _buildPhoneLayout(context, data);

        return RefreshIndicator(
          onRefresh: () => ref
              .read(nutritionControllerProvider.notifier)
              .refresh(DateTime.now()),
          child: Center(
            child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: contentWidth),
              child: CustomScrollView(
                slivers: [
                  SliverPadding(
                    padding: const EdgeInsets.all(AppSpacing.lg),
                    sliver: content,
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildPhoneLayout(BuildContext context, DailyNutritionViewModel data) {
    return SliverList(
      delegate: SliverChildListDelegate([
        DailyNutritionSummary(summary: data.summary, goals: data.goals),
        const SizedBox(height: AppSpacing.lg),
        _buildMacroGrid(context, data),
        const SizedBox(height: AppSpacing.xl),
        MealTimeline(meals: data.meals),
        const SizedBox(height: AppSpacing.xl),
        WaterTracker(water: data.water),
        const SizedBox(height: AppSpacing.xl),
        const MicronutrientSummary(),
        const SizedBox(height: AppSpacing.xl),
        const NutritionQuickActions(),
        const SizedBox(height: AppSpacing.xxl),
      ]),
    );
  }

  Widget _buildTabletLayout(
    BuildContext context,
    DailyNutritionViewModel data,
  ) {
    return SliverToBoxAdapter(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            flex: 1,
            child: Column(
              children: [
                DailyNutritionSummary(summary: data.summary, goals: data.goals),
                const SizedBox(height: AppSpacing.lg),
                _buildMacroGrid(context, data),
                const SizedBox(height: AppSpacing.xl),
                const NutritionQuickActions(),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.xl),
          Expanded(
            flex: 1,
            child: Column(
              children: [
                MealTimeline(meals: data.meals),
                const SizedBox(height: AppSpacing.xl),
                WaterTracker(water: data.water),
                const SizedBox(height: AppSpacing.xl),
                const MicronutrientSummary(),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMacroGrid(BuildContext context, DailyNutritionViewModel data) {
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: AppSpacing.md,
      crossAxisSpacing: AppSpacing.md,
      childAspectRatio: 1.5,
      children: [
        MacroProgressCard(
          title: 'Protein',
          consumed: data.summary.proteinConsumed,
          goal: data.goals.protein,
        ),
        MacroProgressCard(
          title: 'Carbs',
          consumed: data.summary.carbsConsumed,
          goal: data.goals.carbs,
        ),
        MacroProgressCard(
          title: 'Fat',
          consumed: data.summary.fatConsumed,
          goal: data.goals.fat,
        ),
        MacroProgressCard(
          title: 'Fiber',
          consumed: data.summary.fiberConsumed,
          goal: data.goals.fiber,
        ),
      ],
    );
  }
}
