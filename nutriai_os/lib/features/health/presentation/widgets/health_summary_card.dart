import 'package:flutter/material.dart';
import '../../domain/entities/health_activity.dart';

class HealthSummaryCard extends StatelessWidget {
  const HealthSummaryCard({
    required this.summary,
    required this.onRequestPermission,
    super.key,
  });

  final HealthActivitySummary summary;
  final VoidCallback onRequestPermission;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      elevation: 2,
      margin: const EdgeInsets.all(16),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Daily Health & Activity',
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Chip(
                  label: Text(
                    summary.source,
                    style: const TextStyle(fontSize: 12),
                  ),
                  backgroundColor: theme.colorScheme.primaryContainer,
                ),
              ],
            ),
            const SizedBox(height: 16),
            if (summary.permissionStatus != HealthPermissionStatus.granted) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: theme.colorScheme.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      summary.permissionStatus ==
                              HealthPermissionStatus.unsupported
                          ? 'Health services are not supported on this device.'
                          : (summary.permissionStatus ==
                                  HealthPermissionStatus.denied
                              ? 'Health permissions were denied. Connect Google Health Connect or Apple HealthKit to read steps and active calories.'
                              : 'Connect Google Health Connect or Apple HealthKit to read steps and active calories.'),
                      style: theme.textTheme.bodyMedium,
                    ),
                    if (summary.permissionStatus !=
                        HealthPermissionStatus.unsupported) ...[
                      const SizedBox(height: 12),
                      ElevatedButton.icon(
                        onPressed: onRequestPermission,
                        icon: const Icon(Icons.security),
                        label: const Text('Connect Health Permissions'),
                      ),
                    ],
                  ],
                ),
              ),
            ] else ...[
              Row(
                children: [
                  Expanded(
                    child: _MetricTile(
                      title: 'Steps',
                      value: '${summary.steps}',
                      unit: 'count',
                      icon: Icons.directions_walk,
                      color: Colors.blue,
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: _MetricTile(
                      title: 'Active Energy',
                      value: summary.activeCalories.toStringAsFixed(1),
                      unit: 'kcal',
                      icon: Icons.local_fire_department,
                      color: Colors.orange,
                    ),
                  ),
                ],
              ),
              if (summary.steps == 0 && summary.activeCalories == 0.0) ...[
                const SizedBox(height: 12),
                Text(
                  'No activity recorded today',
                  style: theme.textTheme.bodySmall?.copyWith(
                    fontStyle: FontStyle.italic,
                    color: theme.textTheme.bodySmall?.color?.withAlpha(180),
                  ),
                ),
              ],
            ],
          ],
        ),
      ),
    );
  }
}

class _MetricTile extends StatelessWidget {
  const _MetricTile({
    required this.title,
    required this.value,
    required this.unit,
    required this.icon,
    required this.color,
  });

  final String title;
  final String value;
  final String unit;
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: color.withAlpha(25),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withAlpha(76)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, color: color, size: 20),
              const SizedBox(width: 8),
              Text(
                title,
                style: theme.textTheme.bodyMedium?.copyWith(
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            value,
            style: theme.textTheme.headlineSmall?.copyWith(
              fontWeight: FontWeight.bold,
              color: color,
            ),
          ),
          Text(
            unit,
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.textTheme.bodySmall?.color?.withAlpha(180),
            ),
          ),
        ],
      ),
    );
  }
}
