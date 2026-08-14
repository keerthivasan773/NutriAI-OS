import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';

class DonutChartData {
  DonutChartData({
    required this.value,
    required this.color,
    required this.label,
  });
  final double value;
  final Color color;
  final String label;
}

class DonutChartWidget extends StatelessWidget {
  const DonutChartWidget({
    super.key,
    required this.data,
    required this.semanticLabel,
  });
  final List<DonutChartData> data;
  final String semanticLabel;

  @override
  Widget build(BuildContext context) {
    if (data.isEmpty) {
      return Semantics(
        label: semanticLabel,
        child: const Center(child: Text('No data available')),
      );
    }

    final sections = data
        .map(
          (d) => PieChartSectionData(
            value: d.value,
            color: d.color,
            title: d.label,
            radius: 40,
            titleStyle: const TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.bold,
              color: Colors.white,
            ),
          ),
        )
        .toList();

    return Semantics(
      label: semanticLabel,
      child: PieChart(
        PieChartData(
          sections: sections,
          sectionsSpace: 2,
          centerSpaceRadius: 40,
        ),
      ),
    );
  }
}
