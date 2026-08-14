import 'package:flutter/material.dart';
import '../../../../../../core/presentation/charts/line_chart_widget.dart';
import '../../models/workout_trend_view_model.dart';
import 'analytics_card.dart';

class VolumeTrendCard extends StatelessWidget {
  const VolumeTrendCard({super.key, required this.model});
  final WorkoutTrendViewModel model;
  @override
  Widget build(BuildContext context) {
    return AnalyticsCard(
      child: SizedBox(
        height: 200,
        child: LineChartWidget(
          data: model.weeklyVolume,
          semanticLabel: 'Weekly Volume Trend Line Chart',
        ),
      ),
    );
  }
}
