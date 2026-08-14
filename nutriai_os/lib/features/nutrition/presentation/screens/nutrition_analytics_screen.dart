import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../../../../core/design_system/tokens/app_breakpoints.dart';
import '../models/analytics_dummy_data.dart';
import '../constants/analytics_strings.dart';
import '../components/analytics/analytics_overview.dart';
import '../components/analytics/analytics_section.dart';
import '../components/analytics/trend_card.dart';
import '../components/analytics/macro_distribution_card.dart';
import '../components/analytics/goal_completion_card.dart';
import '../components/analytics/water_analytics_card.dart';
import '../components/analytics/weekly_summary_card.dart';
import '../components/analytics/insight_card.dart';

class NutritionAnalyticsScreen extends StatelessWidget {
  const NutritionAnalyticsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Analytics')),
      backgroundColor: Theme.of(context).colorScheme.surface,
      body: SafeArea(child: _buildScrollableContent(context)),
    );
  }

  Widget _buildScrollableContent(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isTablet = constraints.maxWidth >= AppBreakpoints.tablet;
        final isDesktop = constraints.maxWidth >= AppBreakpoints.desktop;
        final double contentWidth =
            isDesktop ? AppBreakpoints.desktop : constraints.maxWidth;

        Widget content = isTablet ? _buildTabletLayout() : _buildPhoneLayout();

        return Center(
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
        );
      },
    );
  }

  Widget _buildPhoneLayout() {
    return SliverList(
      delegate: SliverChildListDelegate([
        const AnalyticsOverview(),
        AnalyticsSection(
          title: AnalyticsStrings.dailyTrend,
          child: TrendCard(data: AnalyticsDummyData.calorieTrend),
        ),
        const AnalyticsSection(
          title: AnalyticsStrings.macroDistribution,
          child: MacroDistributionCard(
            data: AnalyticsDummyData.macroDistribution,
          ),
        ),
        const AnalyticsSection(
          title: AnalyticsStrings.weeklySummary,
          child: WeeklySummaryCard(),
        ),
        const AnalyticsSection(
          title: AnalyticsStrings.goalCompletion,
          child: GoalCompletionCard(goals: AnalyticsDummyData.goals),
        ),
        AnalyticsSection(
          title: AnalyticsStrings.waterTrend,
          child: WaterAnalyticsCard(data: AnalyticsDummyData.waterAnalytics),
        ),
        AnalyticsSection(
          title: AnalyticsStrings.insights,
          child: Column(
            children: AnalyticsDummyData.insights
                .map<Widget>((i) => InsightCard(insight: i))
                .toList(),
          ),
        ),
      ]),
    );
  }

  Widget _buildTabletLayout() {
    return SliverToBoxAdapter(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              children: [
                const AnalyticsOverview(),
                AnalyticsSection(
                  title: AnalyticsStrings.dailyTrend,
                  child: TrendCard(data: AnalyticsDummyData.calorieTrend),
                ),
                const AnalyticsSection(
                  title: AnalyticsStrings.macroDistribution,
                  child: MacroDistributionCard(
                    data: AnalyticsDummyData.macroDistribution,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.xl),
          Expanded(
            child: Column(
              children: [
                const AnalyticsSection(
                  title: AnalyticsStrings.weeklySummary,
                  child: WeeklySummaryCard(),
                ),
                const AnalyticsSection(
                  title: AnalyticsStrings.goalCompletion,
                  child: GoalCompletionCard(goals: AnalyticsDummyData.goals),
                ),
                AnalyticsSection(
                  title: AnalyticsStrings.waterTrend,
                  child: WaterAnalyticsCard(
                    data: AnalyticsDummyData.waterAnalytics,
                  ),
                ),
                AnalyticsSection(
                  title: AnalyticsStrings.insights,
                  child: Column(
                    children: AnalyticsDummyData.insights
                        .map<Widget>((i) => InsightCard(insight: i))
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
