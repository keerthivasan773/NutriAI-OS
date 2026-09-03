import 'package:flutter/material.dart';
import '../components/analytics/analytics_empty_state.dart';

class NutritionAnalyticsScreen extends StatelessWidget {
  const NutritionAnalyticsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Analytics')),
      backgroundColor: Theme.of(context).colorScheme.surface,
      body: const SafeArea(child: AnalyticsEmptyState()),
    );
  }
}
