import 'package:flutter/material.dart';
import '../../models/consistency_view_model.dart';
import 'analytics_card.dart';

class ConsistencyCard extends StatelessWidget {
  const ConsistencyCard({super.key, required this.model});
  final ConsistencyViewModel model;
  @override
  Widget build(BuildContext context) {
    return AnalyticsCard(
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            'Score: ${model.score}',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          Text(
            model.rating,
            style: Theme.of(
              context,
            ).textTheme.bodyMedium?.copyWith(color: Colors.green),
          ),
        ],
      ),
    );
  }
}
