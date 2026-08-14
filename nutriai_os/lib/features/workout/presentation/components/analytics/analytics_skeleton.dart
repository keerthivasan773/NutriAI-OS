import 'package:flutter/material.dart';

class AnalyticsSkeleton extends StatelessWidget {
  const AnalyticsSkeleton({super.key});
  @override
  Widget build(BuildContext context) =>
      const Center(child: CircularProgressIndicator());
}

class AnalyticsEmptyState extends StatelessWidget {
  const AnalyticsEmptyState({super.key});
  @override
  Widget build(BuildContext context) =>
      const Center(child: Text('No analytics data available.'));
}

class AnalyticsErrorState extends StatelessWidget {
  const AnalyticsErrorState({super.key});
  @override
  Widget build(BuildContext context) =>
      const Center(child: Text('Failed to load analytics.'));
}
