import 'package:flutter/material.dart';
import '../../constants/analytics_dimensions.dart';

class AnalyticsCard extends StatelessWidget {
  const AnalyticsCard({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(AnalyticsDimensions.cardRadius),
      ),
      padding: const EdgeInsets.all(16),
      child: child,
    );
  }
}
