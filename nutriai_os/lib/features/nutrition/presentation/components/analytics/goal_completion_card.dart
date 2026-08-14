import 'package:flutter/material.dart';
import 'analytics_card.dart';
import '../../models/goal_completion_view_model.dart';

class GoalCompletionCard extends StatelessWidget {
  const GoalCompletionCard({super.key, required this.goals});
  final List<GoalCompletionViewModel> goals;

  @override
  Widget build(BuildContext context) {
    return AnalyticsCard(
      child: Column(
        children: goals.map((g) {
          final progress = g.daysHit / g.totalDays;
          return Padding(
            padding: const EdgeInsets.only(bottom: 12.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      g.goalName,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                    Text(
                      '${g.daysHit}/${g.totalDays} Days',
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                LinearProgressIndicator(
                  value: progress,
                  borderRadius: BorderRadius.circular(4),
                ),
              ],
            ),
          );
        }).toList(),
      ),
    );
  }
}
