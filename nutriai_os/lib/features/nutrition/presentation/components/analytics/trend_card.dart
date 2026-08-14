import 'package:flutter/material.dart';
import 'analytics_card.dart';
import 'line_chart_widget.dart';
import '../../models/weekly_trend_view_model.dart';
import '../../constants/analytics_dimensions.dart';

class TrendCard extends StatelessWidget {
  const TrendCard({super.key, required this.data});
  final WeeklyTrendViewModel data;

  @override
  Widget build(BuildContext context) {
    return AnalyticsCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(data.title, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 16),
          SizedBox(
            height: AnalyticsDimensions.chartHeight,
            child: LineChartWidget(
              data: data.dataPoints,
              semanticLabel:
                  'Line chart for ${data.title} over the last 7 days',
            ),
          ),
        ],
      ),
    );
  }
}
