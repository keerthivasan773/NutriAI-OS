import 'package:flutter/material.dart';
import '../../models/workout_insight_view_model.dart';
import 'analytics_card.dart';

class InsightCard extends StatelessWidget {
  const InsightCard({super.key, required this.model});
  final WorkoutInsightViewModel model;
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8.0),
      child: AnalyticsCard(
        child: Row(
          children: [
            Icon(
              model.isPositive ? Icons.check_circle : Icons.warning,
              color: model.isPositive ? Colors.green : Colors.orange,
            ),
            const SizedBox(width: 16),
            Expanded(child: Text(model.message)),
          ],
        ),
      ),
    );
  }
}
