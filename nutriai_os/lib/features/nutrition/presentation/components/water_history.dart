import 'package:flutter/material.dart';

class WaterHistory extends StatelessWidget {
  const WaterHistory({super.key, this.recentLogText});
  final String? recentLogText;

  @override
  Widget build(BuildContext context) {
    return Text(
      recentLogText ?? 'No water logged today',
      style: Theme.of(context).textTheme.bodySmall?.copyWith(
            color: Theme.of(context).colorScheme.onSecondaryContainer,
          ),
      overflow: TextOverflow.ellipsis,
    );
  }
}
