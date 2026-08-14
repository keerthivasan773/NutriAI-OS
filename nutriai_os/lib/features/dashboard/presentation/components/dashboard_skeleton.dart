import 'package:flutter/material.dart';
import '../../../../core/design_system/tokens/app_spacing.dart';
import '../../../../core/design_system/tokens/app_radius.dart';

class DashboardSkeleton extends StatelessWidget {
  const DashboardSkeleton({super.key});

  Widget _buildShimmerBox(
    BuildContext context,
    double height, [
    double width = double.infinity,
  ]) {
    return Container(
      height: height,
      width: width,
      decoration: BoxDecoration(
        color: Theme.of(
          context,
        ).colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
        borderRadius: BorderRadius.circular(AppRadius.md),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildShimmerBox(context, 16, 100),
                  const SizedBox(height: 8),
                  _buildShimmerBox(context, 24, 150),
                ],
              ),
              const CircleAvatar(radius: 24, backgroundColor: Colors.black12),
            ],
          ),
          const SizedBox(height: AppSpacing.xl),
          _buildShimmerBox(context, 120),
          const SizedBox(height: AppSpacing.xl),
          Row(
            children: [
              Expanded(child: _buildShimmerBox(context, 100)),
              const SizedBox(width: AppSpacing.md),
              Expanded(child: _buildShimmerBox(context, 100)),
            ],
          ),
        ],
      ),
    );
  }
}
