import 'package:flutter/material.dart';
import 'analytics_card.dart';
import '../../models/nutrition_insight_view_model.dart';

class InsightCard extends StatelessWidget {
  const InsightCard({super.key, required this.insight});
  final NutritionInsightViewModel insight;

  @override
  Widget build(BuildContext context) {
    IconData iconData = Icons.info;
    if (insight.icon == 'star') iconData = Icons.star;
    if (insight.icon == 'water_drop') iconData = Icons.water_drop;

    Color color = Theme.of(context).colorScheme.primary;
    if (insight.severity == 1) color = Colors.orange;
    if (insight.severity == 2) color = Colors.green;

    return Padding(
      padding: const EdgeInsets.only(bottom: 12.0),
      child: AnalyticsCard(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(iconData, color: color, size: 28),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    insight.title,
                    style: Theme.of(context).textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    insight.description,
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
