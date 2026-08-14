import 'package:flutter/material.dart';
import '../../../../../../core/presentation/charts/bar_chart_widget.dart';
import '../../models/personal_record_progress_view_model.dart';
import 'analytics_card.dart';

class PRProgressCard extends StatelessWidget {
  const PRProgressCard({super.key, required this.model});
  final PersonalRecordProgressViewModel model;
  @override
  Widget build(BuildContext context) {
    return AnalyticsCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(model.exercise, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 16),
          SizedBox(
            height: 200,
            child: BarChartWidget(
              data: model.values,
              semanticLabel: 'PR Progress Bar Chart for ${model.exercise}',
            ),
          ),
        ],
      ),
    );
  }
}
