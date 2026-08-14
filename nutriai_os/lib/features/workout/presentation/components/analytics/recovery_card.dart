import 'package:flutter/material.dart';
import '../../models/recovery_view_model.dart';
import 'analytics_card.dart';

class RecoveryCard extends StatelessWidget {
  const RecoveryCard({super.key, required this.model});
  final RecoveryViewModel model;
  @override
  Widget build(BuildContext context) {
    return AnalyticsCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(model.status, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 8),
          LinearProgressIndicator(value: model.percentage / 100),
        ],
      ),
    );
  }
}
