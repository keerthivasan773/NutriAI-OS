import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';

class BarChartWidget extends StatelessWidget {
  const BarChartWidget({
    super.key,
    required this.data,
    required this.semanticLabel,
    this.color = Colors.blue,
  });
  final List<double> data;
  final String semanticLabel;
  final Color color;

  @override
  Widget build(BuildContext context) {
    if (data.isEmpty) {
      return Semantics(
        label: semanticLabel,
        child: const Center(child: Text('No data available')),
      );
    }

    final groups = List.generate(
      data.length,
      (i) => BarChartGroupData(
        x: i,
        barRods: [
          BarChartRodData(
            toY: data[i],
            color: color,
            width: 16,
            borderRadius: BorderRadius.circular(4),
          ),
        ],
      ),
    );

    return Semantics(
      label: semanticLabel,
      child: BarChart(
        BarChartData(
          barGroups: groups,
          titlesData: const FlTitlesData(show: false),
          borderData: FlBorderData(show: false),
          gridData: const FlGridData(show: false),
        ),
      ),
    );
  }
}
