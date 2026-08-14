import 'package:flutter/material.dart';
import 'package:nutriai_os/core/design_system/tokens/app_spacing.dart';

class ChartLegend extends StatelessWidget {
  const ChartLegend({super.key, required this.items});
  final List<LegendItem> items;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: AppSpacing.md,
      runSpacing: AppSpacing.xs,
      children: items.map((item) {
        return Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 12,
              height: 12,
              decoration: BoxDecoration(
                color: item.color,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: AppSpacing.xs),
            Text(item.label, style: Theme.of(context).textTheme.bodySmall),
          ],
        );
      }).toList(),
    );
  }
}

class LegendItem {
  const LegendItem(this.label, this.color);
  final String label;
  final Color color;
}
