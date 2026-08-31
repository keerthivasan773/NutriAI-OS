import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_breakpoints.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../constants/dashboard_strings.dart';
import '../components/dashboard_section.dart';
import '../components/greeting_header.dart';
import '../components/daily_progress_card.dart';
import '../components/metric_card.dart';
import '../components/goal_card.dart';
import '../components/quick_actions_section.dart';
import '../components/weekly_summary_card.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers/dashboard_providers.dart';
import '../controllers/dashboard_state.dart';
import '../../../../core/design_system/widgets/error_state.dart';
import '../components/dashboard_skeleton.dart';
import '../components/dashboard_empty_state.dart';

class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final screenWidth = MediaQuery.of(context).size.width;
    final isTablet = screenWidth >= AppBreakpoints.tablet;

    final state = ref.watch(dashboardControllerProvider);

    return Scaffold(
      body: SafeArea(
        child: state.when(
          initial: () => const DashboardSkeleton(),
          loading: () => const DashboardSkeleton(),
          empty: () => const DashboardEmptyState(),
          error: (err) => ErrorState(
            errorMessage: err.message,
            onRetry: () =>
                ref.read(dashboardControllerProvider.notifier).load(),
          ),
          loaded: (vm) => _buildContent(context, isTablet, vm, ref),
          refreshing: (vm) => _buildContent(context, isTablet, vm, ref),
        ),
      ),
    );
  }

  Widget _buildContent(
    BuildContext context,
    bool isTablet,
    DashboardViewModel vm,
    WidgetRef ref,
  ) {
    return RefreshIndicator(
      onRefresh: () => ref.read(dashboardControllerProvider.notifier).refresh(),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
        child: CustomScrollView(
          slivers: [
            SliverToBoxAdapter(child: GreetingHeader(viewModel: vm.greeting)),
            if (isTablet) _buildTabletLayout(vm) else _buildMobileLayout(vm),
            const SliverToBoxAdapter(child: SizedBox(height: AppSpacing.xxl)),
          ],
        ),
      ),
    );
  }

  Widget _buildMobileLayout(DashboardViewModel vm) {
    return SliverList(
      delegate: SliverChildListDelegate([
        if (vm.dailyProgress != null)
          DashboardSection(
            title: DashboardStrings.dailyProgress,
            child: DailyProgressCard(
              caloriesConsumed: vm.dailyProgress!.caloriesConsumed,
              caloriesGoal: vm.dailyProgress!.caloriesGoal,
            ),
          ),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 2,
            crossAxisSpacing: AppSpacing.md,
            mainAxisSpacing: AppSpacing.md,
            childAspectRatio: 1.2,
          ),
          itemCount: vm.metrics.length,
          itemBuilder: (context, index) {
            return MetricCard(viewModel: vm.metrics[index]);
          },
        ),
        const SizedBox(height: AppSpacing.xl),
        DashboardSection(
          title: DashboardStrings.todaysGoals,
          child: Column(
            children: vm.goals
                .map<Widget>((goal) => GoalCard(viewModel: goal))
                .toList(),
          ),
        ),
        const DashboardSection(
          title: DashboardStrings.quickActions,
          child: QuickActionsSection(),
        ),
        DashboardSection(
          title: DashboardStrings.weeklySummary,
          child: WeeklySummaryCard(summary: vm.weeklySummary.summaryText),
        ),
      ]),
    );
  }

  Widget _buildTabletLayout(DashboardViewModel vm) {
    return SliverToBoxAdapter(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              children: [
                if (vm.dailyProgress != null)
                  DashboardSection(
                    title: DashboardStrings.dailyProgress,
                    child: DailyProgressCard(
                      caloriesConsumed: vm.dailyProgress!.caloriesConsumed,
                      caloriesGoal: vm.dailyProgress!.caloriesGoal,
                    ),
                  ),
                const DashboardSection(
                  title: DashboardStrings.quickActions,
                  child: QuickActionsSection(),
                ),
                DashboardSection(
                  title: DashboardStrings.weeklySummary,
                  child: WeeklySummaryCard(
                    summary: vm.weeklySummary.summaryText,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.xl),
          Expanded(
            child: Column(
              children: [
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    crossAxisSpacing: AppSpacing.md,
                    mainAxisSpacing: AppSpacing.md,
                    childAspectRatio: 1.2,
                  ),
                  itemCount: vm.metrics.length,
                  itemBuilder: (context, index) {
                    return MetricCard(viewModel: vm.metrics[index]);
                  },
                ),
                const SizedBox(height: AppSpacing.xl),
                DashboardSection(
                  title: DashboardStrings.todaysGoals,
                  child: Column(
                    children: vm.goals
                        .map<Widget>((goal) => GoalCard(viewModel: goal))
                        .toList(),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
