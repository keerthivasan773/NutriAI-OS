import 'package:flutter/material.dart';
import 'package:nutriai_os/core/design_system/tokens/app_spacing.dart';

class AnalyticsSection extends StatelessWidget {
  const AnalyticsSection({super.key, required this.title, required this.child});
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: Theme.of(
            context,
          ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: AppSpacing.md),
        child,
        const SizedBox(height: AppSpacing.xl),
      ],
    );
  }
}
