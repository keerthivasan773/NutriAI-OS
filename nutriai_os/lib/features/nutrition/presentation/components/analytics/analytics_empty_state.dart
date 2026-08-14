import 'package:flutter/material.dart';

class AnalyticsEmptyState extends StatelessWidget {
  const AnalyticsEmptyState({super.key});
  @override
  Widget build(BuildContext context) =>
      const Center(child: Text('Not enough data for analytics.'));
}
