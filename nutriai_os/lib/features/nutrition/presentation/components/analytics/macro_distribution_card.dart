import 'package:flutter/material.dart';
import 'analytics_card.dart';
import 'donut_chart_widget.dart';
import 'chart_legend.dart';
import '../../models/macro_distribution_view_model.dart';
import '../../constants/analytics_dimensions.dart';

class MacroDistributionCard extends StatelessWidget {
  const MacroDistributionCard({super.key, required this.data});
  final MacroDistributionViewModel data;

  @override
  Widget build(BuildContext context) {
    return AnalyticsCard(
      child: Column(
        children: [
          SizedBox(
            height: AnalyticsDimensions.chartHeight,
            child: DonutChartWidget(
              data: data,
              semanticLabel:
                  'Donut chart showing macro distribution: ${data.proteinPercentage.toInt()}% protein, ${data.carbsPercentage.toInt()}% carbs, ${data.fatPercentage.toInt()}% fat.',
            ),
          ),
          const SizedBox(height: 16),
          const ChartLegend(
            items: [
              LegendItem('Protein', Colors.redAccent),
              LegendItem('Carbs', Colors.blueAccent),
              LegendItem('Fat', Colors.orangeAccent),
            ],
          ),
        ],
      ),
    );
  }
}
