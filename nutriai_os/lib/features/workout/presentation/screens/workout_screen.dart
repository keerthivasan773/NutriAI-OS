import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers/workout_providers.dart';
import '../components/workout_skeleton.dart';
import '../../../../core/design_system/widgets/empty_state.dart';
import '../../../../core/design_system/widgets/error_state.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../../../../core/design_system/tokens/app_breakpoints.dart';
import '../models/workout_session_view_model.dart';
import '../components/workout_header.dart';
import '../components/workout_overview.dart';
import '../components/workout_quick_actions.dart';
import '../components/active_workout_card.dart';
import '../components/workout_progress_card.dart';
import '../components/personal_record_card.dart';
import '../components/workout_summary_card.dart';

class WorkoutScreen extends ConsumerWidget {
  const WorkoutScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(workoutControllerProvider);

    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      body: SafeArea(
        child: state.when(
          initial: () => const WorkoutSkeleton(),
          loading: () => const WorkoutSkeleton(),
          empty: () => RefreshIndicator(
            onRefresh: () =>
                ref.read(workoutControllerProvider.notifier).refresh(),
            child: const CustomScrollView(
              physics: AlwaysScrollableScrollPhysics(),
              slivers: [
                SliverFillRemaining(
                  child: Center(
                    child: EmptyState(
                      message: 'No workout scheduled for today',
                    ),
                  ),
                ),
              ],
            ),
          ),
          error: (e) => RefreshIndicator(
            onRefresh: () =>
                ref.read(workoutControllerProvider.notifier).refresh(),
            child: CustomScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              slivers: [
                SliverFillRemaining(
                  child: Center(
                    child: ErrorState(
                      errorMessage: e.message,
                      onRetry: () =>
                          ref.read(workoutControllerProvider.notifier).load(),
                    ),
                  ),
                ),
              ],
            ),
          ),
          loaded: (session) => _buildScrollableContent(context, session, ref),
          refreshing: (session) =>
              _buildScrollableContent(context, session, ref),
        ),
      ),
    );
  }

  Widget _buildScrollableContent(
    BuildContext context,
    WorkoutSessionViewModel session,
    WidgetRef ref,
  ) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isTablet = constraints.maxWidth >= AppBreakpoints.tablet;
        final isDesktop = constraints.maxWidth >= AppBreakpoints.desktop;
        final double contentWidth =
            isDesktop ? AppBreakpoints.desktop : constraints.maxWidth;

        Widget content =
            isTablet ? _buildTabletLayout(session) : _buildPhoneLayout(session);

        return Center(
          child: ConstrainedBox(
            constraints: BoxConstraints(maxWidth: contentWidth),
            child: RefreshIndicator(
              onRefresh: () =>
                  ref.read(workoutControllerProvider.notifier).refresh(),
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

  Widget _buildPhoneLayout(WorkoutSessionViewModel session) {
    return SliverList(
      delegate: SliverChildListDelegate([
        WorkoutHeader(
          userName: session.userName,
          workoutFocus: session.workoutName,
        ),
        const SizedBox(height: AppSpacing.xl),
        WorkoutOverview(
          session: session,
          goal: session.goal,
        ),
        const SizedBox(height: AppSpacing.xl),
        const WorkoutQuickActions(),
        const SizedBox(height: AppSpacing.xl),
        ActiveWorkoutCard(data: session),
        const SizedBox(height: AppSpacing.xl),
        WorkoutProgressCard(goal: session.goal),
        const SizedBox(height: AppSpacing.xl),
        const PersonalRecordCard(records: []),
        const SizedBox(height: AppSpacing.xl),
        const WorkoutSummaryCard(data: null),
        const SizedBox(height: AppSpacing.xxl),
      ]),
    );
  }

  Widget _buildTabletLayout(WorkoutSessionViewModel session) {
    return SliverToBoxAdapter(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            flex: 6,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                WorkoutHeader(
                  userName: session.userName,
                  workoutFocus: session.workoutName,
                ),
                const SizedBox(height: AppSpacing.xl),
                WorkoutOverview(
                  session: session,
                  goal: session.goal,
                ),
                const SizedBox(height: AppSpacing.xl),
                const WorkoutQuickActions(),
                const SizedBox(height: AppSpacing.xl),
                ActiveWorkoutCard(data: session),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.xl),
          Expanded(
            flex: 4,
            child: Column(
              children: [
                WorkoutProgressCard(goal: session.goal),
                const SizedBox(height: AppSpacing.xl),
                const PersonalRecordCard(records: []),
                const SizedBox(height: AppSpacing.xl),
                const WorkoutSummaryCard(data: null),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
