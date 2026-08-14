import 'package:flutter/material.dart';
import '../../models/goal_completion_view_model.dart';
import 'analytics_card.dart';

class GoalCompletionCard extends StatelessWidget {
  const GoalCompletionCard({super.key, required this.models});
  final List<GoalCompletionViewModel> models;
  @override
  Widget build(BuildContext context) {
    return AnalyticsCard(
      child: Column(
        children: models
            .map(
              (m) => Padding(
                padding: const EdgeInsets.only(bottom: 8.0),
                child: Row(
                  children: [
                    Expanded(child: Text(m.goal)),
                    Expanded(
                      flex: 2,
                      child: LinearProgressIndicator(value: m.progress),
                    ),
                    const SizedBox(width: 8),
                    Text('${(m.progress * 100).toInt()}%'),
                  ],
                ),
              ),
            )
            .toList(),
      ),
    );
  }
}
