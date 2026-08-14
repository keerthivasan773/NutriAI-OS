import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import '../../models/macro_distribution_view_model.dart';

class DonutChartWidget extends StatelessWidget {
  const DonutChartWidget({
    super.key,
    required this.data,
    required this.semanticLabel,
  });
  final MacroDistributionViewModel data;
  final String semanticLabel;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: semanticLabel,
      child: PieChart(
        PieChartData(
          sectionsSpace: 2,
          centerSpaceRadius: 40,
          sections: [
            PieChartSectionData(
              value: data.proteinPercentage,
              color: Colors.redAccent,
              title: '${data.proteinPercentage.toInt()}%',
              radius: 20,
              titleStyle: const TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            PieChartSectionData(
              value: data.carbsPercentage,
              color: Colors.blueAccent,
              title: '${data.carbsPercentage.toInt()}%',
              radius: 20,
              titleStyle: const TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            PieChartSectionData(
              value: data.fatPercentage,
              color: Colors.orangeAccent,
              title: '${data.fatPercentage.toInt()}%',
              radius: 20,
              titleStyle: const TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
