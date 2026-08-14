import 'package:flutter/material.dart';
import '../../../../../../core/presentation/charts/donut_chart_widget.dart';
import '../../../../../../core/presentation/charts/chart_legend.dart';
import '../../models/muscle_distribution_view_model.dart';
import 'analytics_card.dart';

class MuscleDistributionCard extends StatelessWidget {
  const MuscleDistributionCard({super.key, required this.models});
  final List<MuscleDistributionViewModel> models;
  @override
  Widget build(BuildContext context) {
    final colors = [
      Colors.blue,
      Colors.red,
      Colors.green,
      Colors.orange,
      Colors.purple,
    ];
    final donutData = List.generate(
      models.length,
      (i) => DonutChartData(
        value: models[i].percentage,
        color: colors[i % colors.length],
        label: '${models[i].percentage.toInt()}%',
      ),
    );
    final legendItems = List.generate(
      models.length,
      (i) => {'label': models[i].muscle, 'color': colors[i % colors.length]},
    );

    return AnalyticsCard(
      child: Column(
        children: [
          SizedBox(
            height: 200,
            child: DonutChartWidget(
              data: donutData,
              semanticLabel: 'Muscle Distribution Donut Chart',
            ),
          ),
          const SizedBox(height: 16),
          ChartLegend(items: legendItems),
        ],
      ),
    );
  }
}
