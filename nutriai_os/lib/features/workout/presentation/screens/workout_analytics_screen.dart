import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_breakpoints.dart';
import '../constants/analytics_strings.dart';
import '../models/analytics_dummy_data.dart';
import '../components/analytics/analytics_overview.dart';
import '../components/analytics/analytics_section.dart';
import '../components/analytics/volume_trend_card.dart';
import '../components/analytics/muscle_distribution_card.dart';
import '../components/analytics/pr_progress_card.dart';
import '../components/analytics/consistency_card.dart';
import '../components/analytics/recovery_card.dart';
import '../components/analytics/goal_completion_card.dart';
import '../components/analytics/insight_card.dart';

class WorkoutAnalyticsScreen extends StatelessWidget {
  const WorkoutAnalyticsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      appBar: AppBar(title: const Text('Workout Analytics')),
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            if (constraints.maxWidth >= AppBreakpoints.desktop) {
              return Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(
                    maxWidth: AppBreakpoints.desktop,
                  ),
                  child: _buildLayout(context, isTablet: true),
                ),
              );
            }
            if (constraints.maxWidth >= AppBreakpoints.tablet) {
              return _buildLayout(context, isTablet: true);
            }
            return _buildLayout(context, isTablet: false);
          },
        ),
      ),
    );
  }

  Widget _buildLayout(BuildContext context, {required bool isTablet}) {
    final chartsCol = [
      AnalyticsSection(
        title: AnalyticsStrings.volumeTrend,
        child: VolumeTrendCard(model: AnalyticsDummyData.trend),
      ),
      AnalyticsSection(
        title: AnalyticsStrings.prProgress,
        child: PRProgressCard(model: AnalyticsDummyData.prProgress),
      ),
      AnalyticsSection(
        title: AnalyticsStrings.consistency,
        child: ConsistencyCard(model: AnalyticsDummyData.consistency),
      ),
    ];

    final metricsCol = [
      AnalyticsSection(
        title: AnalyticsStrings.muscleFocus,
        child: MuscleDistributionCard(models: AnalyticsDummyData.muscles),
      ),
      AnalyticsSection(
        title: AnalyticsStrings.recovery,
        child: RecoveryCard(model: AnalyticsDummyData.recovery),
      ),
      AnalyticsSection(
        title: AnalyticsStrings.goals,
        child: GoalCompletionCard(models: AnalyticsDummyData.goals),
      ),
    ];

    if (!isTablet) {
      return CustomScrollView(
        slivers: [
          SliverPadding(
            padding: const EdgeInsets.all(16),
            sliver: SliverList(
              delegate: SliverChildListDelegate([
                const AnalyticsOverview(),
                const SizedBox(height: 24),
                ...chartsCol,
                ...metricsCol,
                AnalyticsSection(
                  title: AnalyticsStrings.insights,
                  child: Column(
                    children: AnalyticsDummyData.insights
                        .map((i) => InsightCard(model: i))
                        .toList(),
                  ),
                ),
              ]),
            ),
          ),
        ],
      );
    }

    return CustomScrollView(
      slivers: [
        SliverPadding(
          padding: const EdgeInsets.all(24),
          sliver: SliverToBoxAdapter(
            child: Column(
              children: [
                const AnalyticsOverview(),
                const SizedBox(height: 24),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(flex: 5, child: Column(children: chartsCol)),
                    const SizedBox(width: 24),
                    Expanded(
                      flex: 5,
                      child: Column(
                        children: [
                          ...metricsCol,
                          AnalyticsSection(
                            title: AnalyticsStrings.insights,
                            child: Column(
                              children: AnalyticsDummyData.insights
                                  .map((i) => InsightCard(model: i))
                                  .toList(),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
