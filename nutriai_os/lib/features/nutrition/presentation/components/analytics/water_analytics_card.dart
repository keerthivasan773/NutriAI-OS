import 'package:flutter/material.dart';
import 'analytics_card.dart';
import 'bar_chart_widget.dart';
import '../../models/water_analytics_view_model.dart';
import '../../constants/analytics_dimensions.dart';

class WaterAnalyticsCard extends StatelessWidget {
  const WaterAnalyticsCard({super.key, required this.data});
  final WaterAnalyticsViewModel data;

  @override
  Widget build(BuildContext context) {
    return AnalyticsCard(
      child: SizedBox(
        height: AnalyticsDimensions.chartHeight,
        child: BarChartWidget(
          data: data.dailyLogs,
          goalY: data.dailyGoal,
          semanticLabel:
              'Bar chart showing daily water intake against a goal of ${data.dailyGoal} liters.',
        ),
      ),
    );
  }
}
