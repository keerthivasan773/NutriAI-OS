import 'package:flutter/material.dart';

class WaterHistory extends StatelessWidget {
  const WaterHistory({super.key});

  @override
  Widget build(BuildContext context) {
    return Text(
      'Recent: 250ml at 10:00 AM',
      style: Theme.of(context).textTheme.bodySmall?.copyWith(
            color: Theme.of(context).colorScheme.onSecondaryContainer,
          ),
      overflow: TextOverflow.ellipsis,
    );
  }
}
