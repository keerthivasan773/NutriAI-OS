import 'package:flutter/material.dart';
import 'package:nutriai_os/core/design_system/tokens/app_spacing.dart';

class AnalyticsCard extends StatelessWidget {
  const AnalyticsCard({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(16),
      ),
      child: child,
    );
  }
}
