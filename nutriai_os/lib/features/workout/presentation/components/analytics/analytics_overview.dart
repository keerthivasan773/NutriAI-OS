import 'package:flutter/material.dart';
import 'analytics_card.dart';

class AnalyticsOverview extends StatelessWidget {
  const AnalyticsOverview({super.key});
  @override
  Widget build(BuildContext context) {
    return AnalyticsCard(
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _buildStat(context, 'Workouts', '12', '+2'),
          _buildStat(context, 'Volume', '55k', '+10%'),
          _buildStat(context, 'PRs', '3', ''),
        ],
      ),
    );
  }

  Widget _buildStat(
    BuildContext context,
    String label,
    String value,
    String trend,
  ) {
    return Column(
      children: [
        Text(
          value,
          style: Theme.of(
            context,
          ).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.bold),
        ),
        Text(label, style: Theme.of(context).textTheme.bodySmall),
        if (trend.isNotEmpty)
          Text(
            trend,
            style: Theme.of(
              context,
            ).textTheme.labelSmall?.copyWith(color: Colors.green),
          ),
      ],
    );
  }
}
